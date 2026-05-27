var _id = "1";
const app = getApp();
const { compressImage, uploadToObs } = require("../../utils/upload.js");

const RELATIONSHIP_TAGS = [
  "好朋友",
  "情侣",
  "单相思",
  "双向暗恋",
  "亲子",
  "兄弟姐妹",
  "青梅竹马",
  "领头 & 跟班",
  "死对头",
  "欢喜冤家",
  "情敌",
  "室友同伴",
  "流浪搭档",
  "邻里玩伴",
  "知己闺蜜",
  "守护陪伴",
  "泛泛之交",
  "互不干涉",
];

Page({
  data: {
    cat: {
      status: "健康",
      classification: 0,
      addPhotoNumber: 0,
      audioNumber: 0,
      classification: "狸花",
      catStatus: "在校（在校喂养/待领养）",
      relationships: [{ tag: "", cat: "" }],
    },
    url: app.globalData.url,
    catStatusOptions: [
      "在校（在校喂养/待领养）",
      "毕业（已领养）",
      "休学（长期未出现）",
      "喵星",
    ],
    catStatusIndex: 0,
    relationshipTags: RELATIONSHIP_TAGS,
    pickers: {
      classification: ["狸花", "橘猫及橘白", "奶牛", "玳瑁及三花", "纯色"],
      isAdoption: ["", "待领养"],
      gender: ["", "公", "母", "未知"],
      addPhotoNumber: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
      audioNumber: ["0", "1", "2", "3"],
      isSterilization: ["", "已绝育", "未绝育"],
    },
    picker_selected: {},
    showFields: {
      showLocation: true,
      showIsAdoption: true,
      showMissingTime: false,
      showDeliveryTime: false,
      showDeathTime: false,
      showDeathReason: false,
    },
    uploadedLifePhotoCount: 0,
  },

  onLoad: function (options) {},

  // 选择日期
  bindDateChange: function (e) {
    console.log("picker发送选择改变，携带值为", e.detail.value);
    const key = e.currentTarget.dataset.key;
    const value = e.detail.value;
    console.log(key);
    this.setData({
      ["cat." + key]: value,
    });
  },

  // 选择了东西
  bindPickerChange(e) {
    const key = e.currentTarget.dataset.key;
    const index = e.detail.value;
    var value = this.data.pickers[key][index];
    console.log(value);
    this.setData({
      ["cat." + key]: value,
    });
  },

  // 猫咪状态变化 → 联动控制字段显隐 + 映射数据库status
  bindCatStatusChange(e) {
    const index = e.detail.value;
    const value = this.data.catStatusOptions[index];

    let dbStatus = "健康";
    let show = {};

    switch (value) {
      case "喵星":
        dbStatus = "离世";
        show = {
          showLocation: false,
          showIsAdoption: false,
          showMissingTime: false,
          showDeliveryTime: false,
          showDeathTime: true,
          showDeathReason: true,
        };
        break;
      case "毕业（已领养）":
        dbStatus = "送养";
        show = {
          showLocation: true,
          showIsAdoption: true,
          showMissingTime: false,
          showDeliveryTime: true,
          showDeathTime: false,
          showDeathReason: false,
        };
        break;
      case "休学（长期未出现）":
        dbStatus = "失踪";
        show = {
          showLocation: true,
          showIsAdoption: false,
          showMissingTime: true,
          showDeliveryTime: false,
          showDeathTime: false,
          showDeathReason: false,
        };
        break;
      default: // 在校
        dbStatus = "健康";
        show = {
          showLocation: true,
          showIsAdoption: true,
          showMissingTime: false,
          showDeliveryTime: false,
          showDeathTime: false,
          showDeathReason: false,
        };
        break;
    }

    this.setData({
      ["cat.catStatus"]: value,
      ["cat.status"]: dbStatus,
      catStatusIndex: index,
      showFields: show,
    });
  },

  // 输入关系标签
  onRelationTagInput(e) {
    const idx = e.currentTarget.dataset.idx;
    const value = e.detail.value;
    const key = `cat.relationships[${idx}].tag`;
    this.setData({ [key]: value });
  },

  // 输入相关猫咪名字
  onRelationCatInput(e) {
    const idx = e.currentTarget.dataset.idx;
    const value = e.detail.value;
    const key = `cat.relationships[${idx}].cat`;
    this.setData({ [key]: value });
  },

  // 添加关系
  onAddRelation() {
    const relationships = [
      ...this.data.cat.relationships,
      { tag: "", cat: "" },
    ];
    this.setData({ "cat.relationships": relationships });
  },

  // 删除关系
  onDeleteRelation(e) {
    const idx = e.currentTarget.dataset.idx;
    const relationships = this.data.cat.relationships.filter(
      (_, i) => i !== idx,
    );
    if (relationships.length === 0) {
      relationships.push({ tag: "", cat: "" });
    }
    this.setData({ "cat.relationships": relationships });
  },

  async uploadAvatar() {
    if (!this.data.cat.name) {
      return wx.showToast({ icon: "none", title: "请先填写猫咪名字" });
    }
    try {
      const res = await new Promise((resolve, reject) => {
        wx.chooseMedia({
          count: 1,
          mediaType: ["image"],
          sizeType: ["original"],
          sourceType: ["album", "camera"],
          success: resolve,
          fail: reject,
        });
      });
      wx.showLoading({ title: "压缩中...", mask: true });
      const tempPath = res.tempFiles[0].tempFilePath;
      const compressedPath = await compressImage(
        "#compressCanvas",
        tempPath,
        "png",
        this,
      );

      wx.showLoading({ title: "上传中...", mask: true });
      const catName = (this.data.cat.name || "").trim() || "unknown";
      const objectKey = `${catName}_circle.png`;
      await uploadToObs(compressedPath, objectKey);

      wx.hideLoading();
      wx.showToast({ title: "上传成功", icon: "success" });
    } catch (e) {
      console.error(e);
      wx.hideLoading();
      if (e.errMsg && e.errMsg.indexOf("cancel") > -1) return;
      wx.showToast({ title: "上传头像失败", icon: "none" });
    }
  },

  async uploadLifePhoto() {
    if (!this.data.cat.name) {
      return wx.showToast({ icon: "none", title: "请先填写猫咪名字" });
    }
    try {
      const res = await new Promise((resolve, reject) => {
        wx.chooseMedia({
          count: 1,
          mediaType: ["image"],
          sizeType: ["original"],
          sourceType: ["album", "camera"],
          success: resolve,
          fail: reject,
        });
      });

      const catName = (this.data.cat.name || "").trim() || "unknown";

      wx.showLoading({
        title: `压缩并上传...`,
        mask: true,
      });
      const tempPath = res.tempFiles[0].tempFilePath;
      const compressedPath = await compressImage(
        "#compressCanvas",
        tempPath,
        "jpg",
        this,
      );

      let objectKey = `${catName}.jpg`;

      const url = await uploadToObs(compressedPath, objectKey);

      let currentPhotos = this.data.cat.lifePhotos || [];
      currentPhotos.push(url);

      this.setData({
        uploadedLifePhotoCount: this.data.uploadedLifePhotoCount + 1,
        ["cat.lifePhotos"]: currentPhotos,
      });

      wx.hideLoading();
      wx.showToast({ title: "上传成功", icon: "success" });
    } catch (e) {
      console.error(e);
      wx.hideLoading();
      if (e.errMsg && e.errMsg.indexOf("cancel") > -1) return;
      wx.showToast({ title: "上传照片失败", icon: "none" });
    }
  },

  upload() {
    // 校验必填项
    if (!this.data.cat.name) {
      wx.showToast({
        icon: "none",
        title: "请填写猫咪名字",
      });
      return;
    }
    if (!this.data.cat.classification) {
      wx.showToast({
        icon: "none",
        title: "请选择毛色分类",
      });
      return;
    }
    if (!this.data.cat.gender) {
      wx.showToast({
        icon: "none",
        title: "请选择性别",
      });
      return;
    }

    // 序列化关系数据
    const relationships = this.data.cat.relationships || [];
    const relationshipJson = JSON.stringify(relationships);
    const relatedCats = relationships
      .map((r) => r.cat)
      .filter(Boolean)
      .join(" ");

    wx.showModal({
      title: "提示",
      content: "确定添加猫吗？",
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({
            title: "更新中...",
          });
          wx.cloud
            .database()
            .collection("Demo")
            .add({
              data: {
                name: this.data.cat.name,
                addPhotoNumber: this.data.cat.addPhotoNumber,
                lifePhotos: this.data.cat.lifePhotos || [],
                nickName: this.data.cat.nickName,
                audioNumber: this.data.cat.audioNumber,
                classification: this.data.cat.classification,
                gender: this.data.cat.gender,
                isAdoption: this.data.cat.isAdoption,
                status: this.data.cat.status,
                isSterilization: this.data.cat.isSterilization,
                sterilizationTime: this.data.cat.sterilizationTime,
                character: this.data.cat.character,
                firstSightingTime: this.data.cat.firstSightingTime,
                appearance: this.data.cat.appearance,
                missingTime: this.data.cat.missingTime,
                relationship: relationshipJson,
                relatedCats: relatedCats,
                notes: this.data.cat.notes,
                deliveryTime: this.data.cat.deliveryTime,
                deathTime: this.data.cat.deathTime,
                deathReason: this.data.cat.deathReason,
                location: this.data.cat.location,
                birthTime: this.data.cat.birthTime,
                lastEditTime: Date(),
                lastEditAdministrator: app.globalData.Administrator,
              },
            })
            .then((res) => {
              wx.showToast({
                icon: "success",
                title: "操作成功",
              });
              setTimeout(() => {
                wx.navigateBack();
              }, 1500);
            })
            .catch((err) => {
              console.error(err);
              wx.showToast({
                icon: "error",
                title: "操作失败",
              });
            });
        } else if (res.cancel) {
          console.log("用户点击取消");
        }
      },
    });
  },

  // 输入了东西
  inputText(e) {
    const key = e.currentTarget.dataset.key;
    const value = e.detail.value;
    this.setData({
      ["cat." + key]: value,
    });
  },
});
//创建audio控件
const myaudio = wx.createInnerAudioContext();
