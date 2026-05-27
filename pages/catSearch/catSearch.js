// pages/catSearch/catSearch.js
const app = getApp();

Page({
  data: {
    // 状态
    isSearching: false,
    hasResult: false,
    hasPhoto: false,
    photoPath: "",

    // 结果
    results: [],
    message: "",

    // 配置
    url: app.globalData.url,
    cacheT: app.globalData.cacheBuster,
  },

  onLoad: function () {
    this.setData({ cacheT: app.globalData.cacheBuster });
  },

  onShow: function () {
    this.setData({ cacheT: app.globalData.cacheBuster });
  },

  /**
   * 拍照
   */
  takePhoto: function () {
    var that = this;
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sourceType: ["camera"],
      sizeType: ["compressed"],
      success: function (res) {
        var tempFilePath = res.tempFiles[0].tempFilePath;
        that.setData({
          photoPath: tempFilePath,
          hasPhoto: true,
          hasResult: false,
          results: [],
          message: "",
        });
        that.startSearch(tempFilePath);
      },
      fail: function (err) {
        if (err.errMsg.indexOf("cancel") === -1) {
          wx.showToast({ title: "拍照失败", icon: "none" });
        }
      },
    });
  },

  /**
   * 从相册选图
   */
  chooseFromAlbum: function () {
    var that = this;
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sourceType: ["album"],
      sizeType: ["compressed"],
      success: function (res) {
        var tempFilePath = res.tempFiles[0].tempFilePath;
        that.setData({
          photoPath: tempFilePath,
          hasPhoto: true,
          hasResult: false,
          results: [],
          message: "",
        });
        that.startSearch(tempFilePath);
      },
      fail: function (err) {
        if (err.errMsg.indexOf("cancel") === -1) {
          wx.showToast({ title: "选图失败", icon: "none" });
        }
      },
    });
  },

  /**
   * 重新选择
   */
  retakePhoto: function () {
    this.setData({
      photoPath: "",
      hasPhoto: false,
      hasResult: false,
      results: [],
      message: "",
    });

    // 弹出选择
    var that = this;
    wx.showActionSheet({
      itemList: ["拍照", "从相册选择"],
      success: function (res) {
        if (res.tapIndex === 0) {
          that.takePhoto();
        } else if (res.tapIndex === 1) {
          that.chooseFromAlbum();
        }
      },
    });
  },

  /**
   * 开始搜索
   */
  startSearch: function (filePath) {
    var that = this;

    that.setData({
      isSearching: true,
      message: "正在识别猫咪...",
    });

    // 压缩并转为 base64
    wx.getFileSystemManager().readFile({
      filePath: filePath,
      encoding: "base64",
      success: function (readRes) {
        var base64Data = readRes.data;

        // 调用云函数
        wx.cloud
          .callFunction({
            name: "catSearch",
            data: {
              imageBase64: base64Data,
            },
          })
          .then(function (callRes) {
            var result = callRes.result;
            var processedResults = (result.results || []).map(function(item) {
              var simNum = parseFloat(item.similarity || 0);
              var desc = '可能相似';
              if (simNum >= 80) desc = '极高相似';
              else if (simNum >= 60) desc = '高度相似';
              else if (simNum >= 40) desc = '中度相似';
              item.similarityDesc = desc;
              return item;
            });
            that.setData({
              isSearching: false,
              hasResult: true,
              results: processedResults,
              message: result.message || "识别完成",
            });

            if (!result.results || result.results.length === 0) {
              wx.showToast({ title: "未找到相似猫咪", icon: "none" });
            }
          })
          .catch(function (err) {
            console.error("云函数调用失败:", err);
            that.setData({
              isSearching: false,
              message: "搜索失败，请稍后重试",
            });
            wx.showToast({ title: "搜索失败", icon: "none" });
          });
      },
      fail: function (err) {
        console.error("读取图片失败:", err);
        that.setData({
          isSearching: false,
          message: "图片读取失败",
        });
        wx.showToast({ title: "图片读取失败", icon: "none" });
      },
    });
  },

  /**
   * 点击猫咪卡片跳转详情
   */
  goToDetail: function (e) {
    var _id = e.currentTarget.dataset._id;
    if (_id) {
      wx.navigateTo({
        url: "/pages/catDetail/catDetail?_id=" + _id,
      });
    }
  },

  /**
   * 预览图片
   */
  previewImage: function (e) {
    var src = e.currentTarget.dataset.src;
    if (src) {
      wx.previewImage({
        urls: [src],
        current: src,
      });
    }
  },

  onShareAppMessage: function () {
    return {
      title: "用照片识别猫咪，看看是哪只喵～",
      path: "pages/catSearch/catSearch",
    };
  },
});
