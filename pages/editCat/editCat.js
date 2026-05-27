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
    cat: {},
    url: app.globalData.url,
    cacheT: app.globalData.cacheBuster,
    classification: 0,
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
      gender: ["", "公", "母", "未知"],
      isAdoption: ["", "待领养"],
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

  // 根据猫咪状态初始化字段显隐
  initShowFields(catStatus) {
    let show = {};
    switch (catStatus) {
      case "喵星":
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
        show = {
          showLocation: true,
          showIsAdoption: false,
          showMissingTime: true,
          showDeliveryTime: false,
          showDeathTime: false,
          showDeathReason: false,
        };
        break;
      default:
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
    this.setData({ showFields: show });
  },

  onLoad: function (options) {
    _id = options._id;
    const db = wx.cloud.database();
    db.collection("Demo")
      .doc(_id)
      .get()
      .then((res) => {
        const catData = res.data;
        if (!catData) {
          wx.showToast({ icon: "none", title: "未找到该猫咪" });
          return;
        }

        // 根据现有status字段映射到catStatus显示值
        const dbStatus = catData.status || "";
        let catStatus = "在校（在校喂养/待领养）";
        let catStatusIndex = 0;
        switch (dbStatus) {
          case "送养":
            catStatus = "毕业（已领养）";
            catStatusIndex = 1;
            break;
          case "失踪":
            catStatus = "休学（长期未出现）";
            catStatusIndex = 2;
            break;
          case "离世":
            catStatus = "喵星";
            catStatusIndex = 3;
            break;
        }

        // 解析现有的关系数据（兼容旧格式）
        catData.relationships = this.parseRelationships(
          catData.relationship,
          catData.relatedCats,
        );
        this.setData({
          cat: catData,
          classification: catData.classification,
          ["cat.catStatus"]: catStatus,
          catStatusIndex: catStatusIndex,
        });
        this.initShowFields(catStatus);

        // 解析 picker 选中索引
        var picker_selected = {};
        const pickers = this.data.pickers;
        for (const key in pickers) {
          const items = pickers[key];
          const value = catData[key];
          const idx = items.findIndex((v) => v === value);
          if (idx === -1 && typeof value === "number") {
            picker_selected[key] = value;
          } else {
            picker_selected[key] = idx >= 0 ? idx : 0;
          }
        }
        this.setData({ picker_selected: picker_selected });
      })
      .catch((err) => {
        console.error("加载猫咪数据失败", err);
        wx.showToast({ icon: "none", title: "加载失败" });
      });
  },

  // 解析关系数据（兼容旧格式）
  parseRelationships(relationship, relatedCats) {
    try {
      const parsed = JSON.parse(relationship);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      /* 不是 JSON 格式，按旧格式处理 */
    }
    // 旧格式：relationship 和 relatedCats 是独立文本
    if (relationship || relatedCats) {
      const tags = relationship
        ? relationship.split(/[、,，\s]+/).filter(Boolean)
        : [];
      const cats = relatedCats
        ? relatedCats.split(/[、,，\s]+/).filter(Boolean)
        : [];
      const maxLen = Math.max(tags.length, cats.length, 1);
      const result = [];
      for (let i = 0; i < maxLen; i++) {
        result.push({ tag: tags[i] || "", cat: cats[i] || "" });
      }
      return result;
    }
    return [{ tag: "", cat: "" }];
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
    // 确保至少留一项
    if (relationships.length === 0) {
      relationships.push({ tag: "", cat: "" });
    }
    this.setData({ "cat.relationships": relationships });
  },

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

  // 删除已经选择的日期
  cancelDate(e) {
    const key = e.currentTarget.dataset.key;
    console.log(e);
    wx.showModal({
      title: "提示",
      content: "确定删除吗？",
      content: "确定删除这个日期吗？",
      success: (res) => {
        if (res.confirm) {
          this.setData({
            ["cat." + key]: "",
          });
        } else if (res.cancel) {
          console.log("用户点击取消");
        }
      },
    });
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
      content: "确定提交吗？",
      success: (res) => {
        if (res.confirm) {
          const db = wx.cloud.database();
          db.collection("Demo")
            .doc(this.data.cat._id)
            .update({
              data: {
                addPhotoNumber: this.data.cat.addPhotoNumber,
                lifePhotos: this.data.cat.lifePhotos || [],
                audioNumber: this.data.cat.audioNumber,
                isAdoption: this.data.cat.isAdoption,
                nickName: this.data.cat.nickName,
                classification: this.data.cat.classification,
                gender: this.data.cat.gender,
                status: this.data.cat.status,
                isSterilization: this.data.cat.isSterilization,
                sterilizationTime: this.data.cat.sterilizationTime,
                character: this.data.cat.character,
                firstSightingTime: this.data.cat.firstSightingTime,
                firstSightingLocation: this.data.cat.firstSightingLocation,
                appearance: this.data.cat.appearance,
                missingTime: this.data.cat.missingTime,
                relationship: relationshipJson,
                relatedCats: relatedCats,
                deliveryTime: this.data.cat.deliveryTime,
                deathTime: this.data.cat.deathTime,
                notes: this.data.cat.notes,
                deathReason: this.data.cat.deathReason,
                location: this.data.cat.location,
                birthTime: this.data.cat.birthTime,
                lastEditTime: db.serverDate(),
                lastEditAdministrator: app.globalData.Administrator || "未知",
              },
            })
            .then(() => {
              // 图片更新后刷新缓存戳，返回列表页时头像加载最新图片
              app.globalData.refreshCache();
              wx.showToast({ icon: "success", title: "操作成功" });
              setTimeout(() => wx.navigateBack(), 1500);
            })
            .catch((err) => {
              console.error(err);
              if (
                String(err).indexOf("permission") > -1 ||
                err.errCode === -502005
              ) {
                wx.showModal({
                  title: "保存失败",
                  content:
                    "因云数据库安全规则限制，无法更新猫咪档案。请前往：微信开发者工具 → 云开发 → 数据库 → Demo → 安全规则，将 update 规则改为 true。",
                });
              } else {
                wx.showToast({ icon: "error", title: "操作失败" });
              }
            });
        }
      },
    });
  },

  delete() {
    wx.showModal({
      title: "提示",
      confirmColor: "red",
      content: "确定删除吗？此操作不可恢复！",
      success: (res) => {
        if (res.confirm) {
          const db = wx.cloud.database();
          db.collection("Demo")
            .doc(this.data.cat._id)
            .remove()
            .then(() => {
              wx.showToast({ icon: "success", title: "删除成功" });
              setTimeout(() => wx.navigateBack(), 1500);
            })
            .catch((err) => {
              console.error(err);
              if (
                String(err).indexOf("permission") > -1 ||
                err.errCode === -502005
              ) {
                wx.showModal({
                  title: "删除失败",
                  content:
                    '因云数据库开发安全规则限制，无法直接删除猫咪档案。请前往：微信开发者工具 → 云开发 → 数据库 → Demo → 安全规则，并确保里面包含: "delete": true',
                });
              } else {
                wx.showToast({ icon: "error", title: "删除失败" });
              }
            });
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
