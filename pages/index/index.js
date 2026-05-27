const app = getApp();

Page({
  data: {
    verify0: 1,
    verify1: 1,
    verify2: 0,
    userId: undefined,
    fostered_cat: [],
    unknown_cat: [],
    dead_cat: [],
    screenWidth: 0,
    screenHeight: 0,
    imgwidth: 0,
    imgheight: 0,
    navbar: ["在校", "毕业", "休学", "喵星"],
    currentTab: 0,
    url: app.globalData.url,
    cacheT: app.globalData.cacheBuster,
    isAdministrator: false,
  },

  goToAddCat() {
    if (this.data.isAdministrator) {
      wx.navigateTo({
        url: "/pages/addCat/addCat",
      });
    }
  },

  goToAiSearch() {
    wx.switchTab({
      url: "/pages/catSearch/catSearch",
    });
  },

  navbarTap: function (e) {
    const idx = e.currentTarget.dataset.idx;
    this.setData({
      currentTab: idx,
    });
    if (idx === 1 && this.data.fostered_cat.length === 0)
      this.loadMoreCat_fostered();
    if (idx === 2 && this.data.unknown_cat.length === 0)
      this.loadMoreCat_unknown();
    if (idx === 3 && this.data.dead_cat.length === 0) this.loadMoreCat_dead();
  },

  loadAnnouncement: function () {
    wx.cloud
      .database()
      .collection("Announcements")
      .orderBy("createTime", "desc")
      .limit(1)
      .get()
      .then((res) => {
        if (res.data && res.data.length > 0) {
          this.setData({
            announcementText: res.data[0].content,
            announcementId: res.data[0]._id,
          });
        }
      })
      .catch((err) => {
        console.error("加载公告失败", err);
      });
  },

  adminManageAnnouncement: function () {
    if (!app.globalData.isAdministrator) return;
    wx.showActionSheet({
      itemList: ["发布新公告", "删除当前公告"],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.showModal({
            title: "发布公告",
            editable: true,
            placeholderText: "请输入公告内容",
            success: (modalRes) => {
              if (modalRes.confirm && modalRes.content) {
                wx.cloud
                  .database()
                  .collection("Announcements")
                  .add({
                    data: {
                      content: modalRes.content,
                      createTime: wx.cloud.database().serverDate(),
                    },
                  })
                  .then(() => {
                    wx.showToast({ title: "发布成功", icon: "success" });
                    this.loadAnnouncement();
                  });
              }
            },
          });
        } else if (res.tapIndex === 1) {
          if (this.data.announcementId) {
            wx.cloud
              .database()
              .collection("Announcements")
              .doc(this.data.announcementId)
              .remove()
              .then(() => {
                wx.showToast({ title: "删除成功", icon: "success" });
                this.setData({ announcementText: "", announcementId: "" });
                this.loadAnnouncement();
              });
          }
        }
      },
    });
  },

  async onLoad(options) {
    this.loadAnnouncement();

    wx.cloud
      .database()
      .collection("Verify")
      .where({ VerifyContent: "1" })
      .get()
      .then((res) => {
        if (res.data.length > 0 && res.data[0].VerifyContent) {
          this.setData({ verify1: 0, verify2: 1, verify0: 0 });
        }
      })
      .catch((res) => {
        if (this.data.verify0) {
          this.setData({ verify1: 1, verify2: 0 });
        }
      });

    if (options && Object.keys(options).length !== 0) {
      this.setData({ currentTab: parseInt(options.currentTab) });
    }
    this.loadDataForCurrentTab();
    this.checkAdminStatus();
  },

  // 每次页面显示时刷新缓存戳（编辑猫咪返回后更新头像）
  onShow() {
    this.setData({ cacheT: app.globalData.cacheBuster });
  },

  // 检查是否为管理员
  async checkAdminStatus() {
    try {
      const db = wx.cloud.database();
      let openid = null;

      try {
        const { result } = await wx.cloud.callFunction({ name: "login" });
        if (result && result.openid) openid = result.openid;
      } catch (e) {
        console.warn("无 login 云函数，尝试本地获取 openid");
      }

      if (!openid) {
        try {
          const addRes = await db.collection("NewPeople").add({
            data: { time: db.serverDate() },
          });
          const getRes = await db.collection("NewPeople").doc(addRes._id).get();
          openid = getRes.data._openid;
        } catch (e) {
          console.warn("利用 NewPeople 获取 openid 失败", e);
        }
      }

      if (!openid) {
        const fallRes = await db.collection("DemoAdministrator").get();
        if (fallRes.data && fallRes.data.length > 0) {
          app.globalData.isAdministrator = true;
          app.globalData.Administrator = fallRes.data[0].name;
          this.setData({ isAdministrator: true, userId: "unknown" });
        }
        return;
      }

      this.setData({ userId: openid });

      const _ = db.command;
      const res = await db
        .collection("DemoAdministrator")
        .where(_.or([{ userId: openid }, { _openid: openid }]))
        .get();

      if (res.data && res.data.length > 0) {
        app.globalData.isAdministrator = true;
        app.globalData.Administrator = res.data[0].name;
        this.setData({ isAdministrator: true });
        const pages = getCurrentPages();
        const aboutPage = pages.find((p) => p.route === "pages/about/about");
        if (aboutPage) {
          aboutPage.setData({ isAdministrator: true });
        }
      } else {
        this.setData({ isAdministrator: false });
        app.globalData.isAdministrator = false;
      }
    } catch (err) {
      console.error("检查管理员状态失败", err);
      this.setData({ isAdministrator: false });
    }
  },

  // 按当前 tab 加载对应数据
  loadDataForCurrentTab() {
    const tab = this.data.currentTab;
    if (tab === 1) this.loadMoreCat_fostered();
    if (tab === 2) this.loadMoreCat_unknown();
    if (tab === 3) this.loadMoreCat_dead();
  },

  editCat(e) {
    const _id = e.currentTarget.dataset._id;
    if (app.globalData.isAdministrator) {
      wx.navigateTo({
        url: "/pages/editCat/editCat?_id=" + _id,
      });
    }
  },

  imageTap(e) {
    if (app.globalData.isAdministrator) {
      wx.navigateTo({
        url: "/pages/addCat/addCat",
      });
    }
  },

  onReachBottom: function () {
    if (this.data.currentTab === 1) this.loadMoreCat_fostered();
    if (this.data.currentTab === 2) this.loadMoreCat_unknown();
    if (this.data.currentTab === 3) this.loadMoreCat_dead();
  },

  loadMoreCat_fostered() {
    const fostered_cat = this.data.fostered_cat;
    const db = wx.cloud.database();
    db.collection("Demo")
      .where({ status: "送养" })
      .orderBy("deliveryTime", "desc")
      .skip(fostered_cat.length)
      .limit(20)
      .get()
      .then((res) => {
        this.setData({
          fostered_cat: fostered_cat.concat(res.data),
        });
      })
      .catch(console.error);
  },

  loadMoreCat_unknown() {
    const unknown_cat = this.data.unknown_cat;
    const db = wx.cloud.database();
    db.collection("Demo")
      .where({ status: "失踪" })
      .orderBy("missingTime", "desc")
      .skip(unknown_cat.length)
      .limit(20)
      .get()
      .then((res) => {
        this.setData({
          unknown_cat: unknown_cat.concat(res.data),
        });
      })
      .catch(console.error);
  },

  loadMoreCat_dead() {
    const dead_cat = this.data.dead_cat;
    const db = wx.cloud.database();
    db.collection("Demo")
      .where({ status: "离世" })
      .orderBy("deathTime", "desc")
      .skip(dead_cat.length)
      .limit(20)
      .get()
      .then((res) => {
        this.setData({
          dead_cat: dead_cat.concat(res.data),
        });
      })
      .catch(console.error);
  },

  onShareAppMessage: function (ops) {
    if (ops.from === "button") console.log(ops.target);
    return {
      path: "pages/index/index?currentTab=" + this.data.currentTab,
      success: function (res) {
        console.log("转发成功:" + JSON.stringify(res));
      },
      fail: function (res) {
        console.log("转发失败:" + JSON.stringify(res));
      },
    };
  },

  onShareTimeline: function (res) {
    if (ops.from === "button") console.log(ops.target);
    return {
      path: "pages/index/index?currentTab=" + this.data.currentTab,
      success: function (res) {
        console.log("转发成功:" + JSON.stringify(res));
      },
      fail: function (res) {
        console.log("转发失败:" + JSON.stringify(res));
      },
    };
  },
});
