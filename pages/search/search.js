const app = getApp();

Page({
  data: {
    cat: [],
    inputValue: "",
    url: app.globalData.url,
    cacheT: app.globalData.cacheBuster,
    hasSearched: false,
  },

  onShow() {
    this.setData({ cacheT: app.globalData.cacheBuster });
  },

  loadMorecat() {
    const db = wx.cloud.database();
    db.collection("Demo")
      .where({
        name: db.RegExp({
          regexp: ".*" + this.data.inputValue + ".*",
          options: "i",
        }),
      })
      .get()
      .then((res) => {
        this.setData({
          cat: res.data,
        });
      })
      .catch(console.error);
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom: function () {
    this.loadMorecat();
  },

  editCat(e) {
    const _id = e.currentTarget.dataset._id;
    if (app.globalData.isAdministrator) {
      wx.navigateTo({
        url: "/pages/editCat/editCat?_id=" + _id,
      });
    }
  },

  bindKeyInput: function (e) {
    if (e.detail.value == "") {
      this.setData({
        cat: [],
        hasSearched: false,
      });
    } else {
      this.setData({
        inputValue: e.detail.value,
        hasSearched: true,
      });
      this.loadMorecat();
    }
  },

  // 搜索栏输入名字后页面跳转
  bindconfirmT: function (e) {
    if (e.detail.value) {
      const db = wx.cloud.database();
      db.collection("Demo")
        .where({
          name: db.RegExp({
            regexp: ".*" + e.detail.value + ".*",
            options: "i",
          }),
        })
        .get()
        .then((res) => {
          if (res.data && res.data.length > 0) {
            wx.navigateTo({
              url: "/pages/catDetail/catDetail?_id=" + res.data[0]._id,
            });
          }
        })
        .catch(console.error);
    }
  },
});
