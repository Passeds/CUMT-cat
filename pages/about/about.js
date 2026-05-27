const app = getApp();

Page({
  data: {
    screenWidth: 0,
    screenHeight: 0,
    imgwidth: 0,
    imgheight: 0,
    isAdministrator: false,
    showApply: false,
    applyName: "",
    applyCode: "",
  },

  onLoad() {
    this.setData({
      isAdministrator: app.globalData.isAdministrator,
    });
  },

  onShow() {
    this.setData({
      isAdministrator: app.globalData.isAdministrator,
    });
  },

  // 打开申请弹窗
  showApplyModal() {
    this.setData({ showApply: true });
  },

  // 关闭申请弹窗
  closeApplyModal() {
    this.setData({ showApply: false, applyName: "", applyCode: "" });
  },

  // 前往管理员审批页
  goAdminApproval() {
    wx.navigateTo({
      url: "/pages/adminApproval/adminApproval",
    });
  },

  // 输入称呼
  inputName(e) {
    this.setData({ applyName: e.detail.value });
  },

  // 输入邀请码
  inputCode(e) {
    this.setData({ applyCode: e.detail.value });
  },

  // 提交申请
  submitApply() {
    const name = this.data.applyName.trim();
    if (!name) {
      wx.showToast({ icon: "none", title: "请填写你的称呼" });
      return;
    }
    wx.showLoading({ title: "提交中..." });
    const db = wx.cloud.database();
    db.collection("adminApply")
      .add({
        data: {
          name,
          inviteCode: this.data.applyCode.trim(),
          status: "pending",
          createTime: db.serverDate(),
        },
      })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: "申请已提交！请等待审核～", icon: "success" });
        this.closeApplyModal();
      })
      .catch((err) => {
        wx.hideLoading();
        wx.showToast({ title: "提交失败，请重试", icon: "error" });
        console.error(err);
      });
  },

  //转发功能
  onShareAppMessage: function () {
    let users = wx.getStorageSync("user");
    if (res.from === "button") {
    }
    return {
      path: "pages/about/about", // 路径，传递参数到指定页面。
      success: function (res) {},
    };
  },

  // 转发到朋友圈
  onShareTimeline: function (res) {
    if (ops.from === "button") {
      // 来自页面内转发按钮
      console.log(ops.target);
    }
    return {
      path: "pages/about/about", // 路径，传递参数到指定页面。
      success: function (res) {
        // 转发成功
        console.log("转发成功:" + JSON.stringify(res));
      },
      fail: function (res) {
        // 转发失败
        console.log("转发失败:" + JSON.stringify(res));
      },
    };
  },

  onPullDownRefresh: function () {
    wx.stopPullDownRefresh();
  },

  copy1: function (e) {
    var self = this;
    wx.setClipboardData({
      data: "北大猫协", //需要复制的内容
      success: function (res) {
        // self.setData({copyTip:true}),
      },
    });
  },
  copyEmail: function () {
    wx.setClipboardData({
      data: "08231565@cumt.edu.cn",
      success: () => wx.showToast({ title: "邮箱已复制" }),
    });
  },
  copyPhone: function () {
    wx.setClipboardData({
      data: "19551801906",
      success: () => wx.showToast({ title: "手机号已复制" }),
    });
  },
  copy2: function (e) {
    var self = this;
    wx.setClipboardData({
      data: "https://gitee.com/circlelq/yan-yuan-mao-su-cha-shou-ce", //需要复制的内容
      success: function (res) {
        // self.setData({copyTip:true}),
      },
    });
  },
  codeimgdata: {
    images: "/pages/images/huihui.png",
    imgList: ["/pages/images/huihui.png"],
  },
  previewImg: function (e) {
    console.log(1);
    var current = this.codeimgdata.images;
    wx.previewImage({
      current: current,
      urls: this.codeimgdata.imgList,
    });
  },
});
