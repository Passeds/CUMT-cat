const app = getApp();

// 毛色对应的暖色系
const COLOR_PALETTE = {
  橘猫及橘白: "#F5A623",
  狸花: "#8B8682",
  奶牛: "#444444",
  玳瑁及三花: "#D4A574",
  纯色: "#A8A8A8",
};
const DEFAULT_COLOR = "#C8C8C8";

// 地点条形的颜色渐变
const LOCATION_COLORS = ["#E8833A", "#D4733A", "#C0693A", "#A85D3A", "#8C4E3A"];

Page({
  data: {
    loading: true,
    url: app.globalData.url,
    cacheT: app.globalData.cacheBuster,
    updateTime: "",
    colorData: [],
    locationData: [],
    starData: [],
  },

  onLoad() {
    this.loadAllData();
  },

  async loadAllData() {
    this.setData({ loading: true });
    try {
      // 一次性循环拉取所有"健康"（在校）的小猫数据，突破客户端单次 20 条的限制
      const allHealthyCats = await this.fetchAllHealthyCats();

      // 并行查询数据
      await Promise.all([
        this.loadColorStats(allHealthyCats),
        this.loadLocationStats(allHealthyCats),
        this.loadStarStats(),
        this.loadSterilizationStats(allHealthyCats),
      ]);
      this.setData({
        loading: false,
        updateTime: this.formatTime(new Date()),
      });
    } catch (err) {
      console.error("统计数据加载失败", err);
      wx.showToast({ icon: "none", title: "数据加载失败" });
      this.setData({ loading: false });
    }
  },

  // 突破限制：客户端拉取全部在校猫咪数据
  async fetchAllHealthyCats() {
    const db = wx.cloud.database();
    const collection = db.collection("Demo");
    const whereClause = { status: "健康" };

    const countResult = await collection.where(whereClause).count();
    const total = countResult.total;
    const batchTimes = Math.ceil(total / 20);
    const tasks = [];
    for (let i = 0; i < batchTimes; i++) {
      tasks.push(
        collection
          .where(whereClause)
          .skip(i * 20)
          .limit(20)
          .get(),
      );
    }

    const results = await Promise.all(tasks);
    let allCats = [];
    for (let i = 0; i < results.length; i++) {
      allCats = allCats.concat(results[i].data);
    }
    return allCats;
  },

  // ====== 模块4：绝育猫咪数量统计 ======
  async loadSterilizationStats(cats) {
    let spayedCount = 0;
    let unspayedCount = 0;
    let unknownCount = 0;

    cats.forEach((c) => {
      if (c.isSterilization === "已绝育") spayedCount++;
      else if (c.isSterilization === "未绝育") unspayedCount++;
      else unknownCount++;
    });

    const total = spayedCount + unspayedCount + unknownCount;
    const spayedRate =
      total > 0 ? ((spayedCount / total) * 100).toFixed(1) : "0.0";

    this.setData({
      sterilizationData: {
        spayedCount,
        unspayedCount,
        unknownCount,
        spayedRate,
        total,
      },
      progressStyle: 'width:' + spayedRate + '%',
    });
  },

  // ====== 模块1：毛色分布统计 ======
  async loadColorStats(cats) {
    const countMap = {};
    cats.forEach((c) => {
      const cls = c.classification || "其他";
      countMap[cls] = (countMap[cls] || 0) + 1;
    });

    const total = cats.length;
    const colorData = [];
    for (const [name, count] of Object.entries(countMap)) {
      const color = COLOR_PALETTE[name] || DEFAULT_COLOR;
      colorData.push({
        name,
        count,
        pct: total > 0 ? ((count / total) * 100).toFixed(1) : "0.0",
        color,
        dotStyle: "background:" + color,
      });
    }
    colorData.sort((a, b) => b.count - a.count);

    this.setData({ colorData });
  },

  // 画饼图逻辑已移除，改用更现代的卡片流式布局展示毛色

  // ====== 模块2：出没地点热度 Top5 ======
  async loadLocationStats(cats) {
    const countMap = {};
    cats.forEach((c) => {
      const loc = (c.location || "").trim();
      if (!loc) return;
      countMap[loc] = (countMap[loc] || 0) + 1;
    });

    const sorted = Object.entries(countMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const maxCount = sorted.length > 0 ? sorted[0][1] : 1;
    const locationData = sorted.map(([name, count], i) => {
      const barWidth = (count / maxCount) * 100;
      const color =
        LOCATION_COLORS[i] || LOCATION_COLORS[LOCATION_COLORS.length - 1];
      return {
        name,
        count,
        barWidth,
        color,
        barStyle: "width:" + barWidth + "%;background:" + color,
      };
    });

    this.setData({ locationData });
  },

  // ====== 模块3：明星小猫领奖台 Top3 ======
  async loadStarStats() {
    const db = wx.cloud.database();
    const res = await db
      .collection("Demo")
      .where({ status: "健康" })
      .orderBy("clicks", "desc")
      .limit(3)
      .get();
    const sample = res.data || [];
    const starData = sample.map((c, i) => ({
      _id: c._id || "mock_" + i,
      name: c.name || "猫咪",
      views: c.clicks || 0,
      avatarUrl:
        this.data.url + encodeURIComponent(c.name || "猫咪") + "_circle.png?t=" + this.data.cacheT,
    }));

    this.setData({ starData });
  },

  // 图片加载失败时替换为默认占位图
  onImageError(e) {
    const index = e.currentTarget.dataset.index;
    const starData = this.data.starData;
    if (index >= 0 && index < starData.length) {
      starData[index].avatarUrl = "/images/default_cat.png";
      this.setData({ starData });
    }
  },

  // 跳转到详情页
  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      wx.navigateTo({
        url: "/pages/catDetail/catDetail?_id=" + id,
      });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadAllData().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  formatTime(date) {
    const y = date.getFullYear();
    const M = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    const h = String(date.getHours()).padStart(2, "0");
    const m = String(date.getMinutes()).padStart(2, "0");
    return `${y}.${M}.${d} ${h}:${m}`;
  },
});
