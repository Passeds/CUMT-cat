const app = getApp();

Page({
  data: {
    cat: [],
    screenWidth: 0,
    screenHeight: 0,
    imgwidth: 0,
    imgheight: 0,
    url: app.globalData.url,
  },

  editCat(e) {
    const _id = e.currentTarget.dataset._id;
    if (app.globalData.isAdministrator) {
      wx.navigateTo({
        url: "/pages/editCat/editCat?_id=" + _id,
      });
    }
  },

  onLoad: function (options) {
    this.loadMoreCat();
  },

  onReachBottom: function () {
    this.loadMoreCat();
  },

  loadMoreCat() {
    const cat = this.data.cat;
    wx.cloud
      .database()
      .collection("Demo")
      .where({
        status: "健康",
      })
      .orderBy("isAdoption", "desc")
      .skip(cat.length)
      .limit(20)
      .get()
      .then((res) => {
        const data = res.data;
        this.setData({
          cat: cat.concat(data),
        });
      })
      .catch(console.error);
  },
});
