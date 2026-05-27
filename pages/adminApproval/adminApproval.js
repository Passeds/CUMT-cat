const app = getApp();

Page({
  data: {
    applyList: [],
    loading: true,
  },

  onLoad() {
    this.fetchApplies();
  },

  onPullDownRefresh() {
    this.fetchApplies().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  async fetchApplies() {
    this.setData({ loading: true });
    try {
      // 获取待审批列表
      const res = await wx.cloud
        .database()
        .collection("adminApply")
        .where({
          status: "pending",
        })
        .orderBy("createTime", "desc")
        .get();

      this.setData({
        applyList: res.data,
        loading: false,
      });
    } catch (err) {
      console.error("获取申请列表失败", err);
      this.setData({ loading: false });
      wx.showToast({ title: "加载失败", icon: "error" });
    }
  },

  // 审批通过
  async passApply(e) {
    const { id, openid, name } = e.currentTarget.dataset;
    wx.showModal({
      title: "确认通过",
      content: `确定要将【${name}】设为管理员吗？`,
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: "处理中" });
          try {
            const db = wx.cloud.database();
            // 1. 将用户加入管理员集合 DemoAdministrator
            await db.collection("DemoAdministrator").add({
              data: {
                userId: openid,
                name: name,
                createTime: db.serverDate(),
              },
            });
            // 2. 更新申请状态为 passed
            await db
              .collection("adminApply")
              .doc(id)
              .update({
                data: { status: "passed" },
              });

            wx.hideLoading();
            // 从本地列表移除该申请（即使因权限 update 没成功，UI 上也不留脏数据）
            this.setData({
              applyList: this.data.applyList.filter((item) => item._id !== id),
            });
            wx.showToast({ title: "操作成功", icon: "success" });
          } catch (err) {
            wx.hideLoading();
            console.error("通过失败", err);
            // 判断是否为权限错误
            if (
              err.errCode === -502005 ||
              String(err).indexOf("permission") > -1
            ) {
              wx.showModal({
                title: "权限不足",
                content:
                  "管理员申请记录虽已添加到 DemoAdministrator，但因云数据库安全规则限制，无法更新申请状态。请前往：微信开发者工具 → 云开发 → 数据库 → adminApply → 安全规则，将 update 规则改为 true 后重试。",
              });
            } else {
              wx.showToast({ title: "操作失败", icon: "error" });
            }
          }
        }
      },
    });
  },

  // 审批拒绝
  async rejectApply(e) {
    const { id, name } = e.currentTarget.dataset;
    wx.showModal({
      title: "确认拒绝",
      content: `确定要拒绝【${name}】的管理员申请吗？`,
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: "处理中" });
          try {
            const db = wx.cloud.database();
            await db
              .collection("adminApply")
              .doc(id)
              .update({
                data: { status: "rejected" },
              });
            wx.hideLoading();
            // 从本地列表移除
            this.setData({
              applyList: this.data.applyList.filter((item) => item._id !== id),
            });
            wx.showToast({ title: "已拒绝", icon: "success" });
          } catch (err) {
            wx.hideLoading();
            console.error("拒绝失败", err);
            if (
              err.errCode === -502005 ||
              String(err).indexOf("permission") > -1
            ) {
              wx.showModal({
                title: "权限不足",
                content:
                  "因云数据库安全规则限制，无法更新申请记录。请前往：微信开发者工具 → 云开发 → 数据库 → adminApply → 安全规则，将 update 规则改为 true 后重试。",
              });
            } else {
              wx.showToast({ title: "操作失败", icon: "error" });
            }
          }
        }
      },
    });
  },
});
