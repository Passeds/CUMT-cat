//app.js
App({
  onLaunch: async function () {
    // 初始化微信云开发
    wx.cloud.init({
      env: "cloud1-d7gj8ela81b85af05", // 从云开发控制台-设置里复制
      traceUser: true,
    });

    if (wx.canIUse("getUpdateManager")) {
      const updateManager = wx.getUpdateManager();
      updateManager.onCheckForUpdate(function (res) {
        if (res.hasUpdate) {
          updateManager.onUpdateReady(function () {
            wx.showModal({
              title: "更新提示",
              content: "新版本已经准备好，是否重启应用？",
              success: function (res) {
                if (res.confirm) {
                  updateManager.applyUpdate();
                }
              },
            });
          });
          updateManager.onUpdateFailed(function () {
            wx.showModal({
              title: "已经有新版本了哟~",
              content: "新版本已经上线啦~，请您删除当前小程序，重新搜索打开哟~",
            });
          });
        }
      });
    } else {
      wx.showModal({
        title: "提示",
        content:
          "当前微信版本过低，无法使用该功能，请升级到最新微信版本后重试。",
      });
    }
  },

  globalData: {
    isAdministrator: false,
    Administrator: undefined,
    url: "https://zheng-641f.obs.cn-east-3.myhuaweicloud.com/image/",
    // 缓存戳，各页面 data 中的 cacheT 由此初始化 |
    cacheBuster: Date.now(),
    // 手动刷新缓存（管理员上传图片后调用）    |
    refreshCache() {                          // |
      this.cacheBuster = Date.now();           // |
    },                                         // v
    obsBucketUrl: "https://zheng-641f.obs.cn-east-3.myhuaweicloud.com",
    obsSignatureFunctionName: "getObsUploadAuth",
  },
});

wx.showShareMenu({
  withShareTicket: true,
});

wx.setInnerAudioOption({
  obeyMuteSwitch: false,
});
