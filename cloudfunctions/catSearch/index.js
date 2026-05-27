// 云函数：以图搜猫（通义千问 qwen-vl-plus 多模态）
// 核心流程：
//   1. qwen-vl-plus 识别图片 → 输出猫咪特征描述文本
//   2. qwen-vl-plus 比对所有猫咪信息 → 返回 top 3
//   3. 无 API 时降级为随机推荐

const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 阿里云 DashScope API 配置
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || "";
const DASHSCOPE_API_URL =
  "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const MODEL = "qwen-vl-plus";

// 华为 OBS 图片 URL 前缀
const OBS_URL_PREFIX =
  "https://zheng-641f.obs.cn-east-3.myhuaweicloud.com/image/";

/**
 * 通用 API 调用
 */
function callAPI(messages, maxTokens) {
  var https = require("https");
  var url = require("url");

  var postData = JSON.stringify({
    model: MODEL,
    messages: messages,
    temperature: 0.3,
    max_tokens: maxTokens || 500,
  });

  var parsedUrl = url.parse(DASHSCOPE_API_URL);

  return new Promise(function (resolve, reject) {
    var req = https.request(
      {
        hostname: parsedUrl.hostname,
        path: parsedUrl.path,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + DASHSCOPE_API_KEY,
          "Content-Length": Buffer.byteLength(postData),
        },
        timeout: 30000,
      },
      function (res) {
        var body = "";
        res.on("data", function (chunk) { body += chunk; });
        res.on("end", function () {
          try {
            var data = JSON.parse(body);
            if (res.statusCode !== 200) {
              reject(new Error("API " + res.statusCode + ": " + (data.error ? data.error.message : body.substring(0, 200))));
            } else {
              resolve(data.choices[0].message.content);
            }
          } catch (e) {
            reject(new Error("解析响应失败: " + body.substring(0, 200)));
          }
        });
      }
    );
    req.on("error", function (e) { reject(new Error("请求失败: " + e.message)); });
    req.on("timeout", function () { req.destroy(); reject(new Error("超时")); });
    req.write(postData);
    req.end();
  });
}

/**
 * 步骤 1：识别图片 → 输出猫咪特征描述
 */
async function describeImage(imageBase64) {
  var base64Data = imageBase64;
  if (imageBase64.indexOf("base64,") !== -1) {
    base64Data = imageBase64.split("base64,")[1];
  }

  var messages = [{
    role: "user",
    content: [
      {
        type: "image_url",
        image_url: { url: "data:image/jpeg;base64," + base64Data },
      },
      {
        type: "text",
        text:
          "请仔细观察这张猫的照片，用100字左右中文描述它的特征，包含毛色花纹、体型、面部特征、明显标记。只返回描述文本。",
      },
    ],
  }];

  var desc = await callAPI(messages, 300);
  return desc.trim();
}

/**
 * 步骤 2：比对猫咪列表 → 返回 top 3（含真实相似度分数）
 */
async function matchCats(userDesc, cats) {
  var catList = cats
    .map(function (cat, idx) {
      return (idx + 1) + ". " + cat.name + "：" + cat.desc;
    })
    .join("\n");

  var messages = [{
    role: "user",
    content:
      "请从猫咪列表中选出与下面描述最相似的3只，按相似度从高到低排列。" +
      "返回JSON数组，每项含name和score（0-100整数），如：[{\"name\":\"猫A\",\"score\":95},{\"name\":\"猫B\",\"score\":82}]。" +
      "score必须是你判断的真实相似度，不要都一样，不要加其他内容。\n\n" +
      "照片中的猫咪描述：\n「" + userDesc + "」\n\n" +
      "猫咪列表：\n" + catList,
  }];

  var result = await callAPI(messages, 300);
  result = result.trim();

  console.log("[DEBUG] AI 匹配原始返回:", result);

  // 解析 JSON
  var s = result.indexOf("[");
  var e = result.lastIndexOf("]");
  if (s !== -1 && e !== -1 && e > s) {
    try {
      var arr = JSON.parse(result.substring(s, e + 1));
      if (Array.isArray(arr)) {
        // 兼容两种格式：[{name,score}] 或 ["猫A","猫B"]
        return arr.map(function (item, idx) {
          if (typeof item === "string") {
            return { name: item, score: Math.round(95 - idx * 8) };
          }
          return { name: item.name, score: typeof item.score === "number" ? item.score : 90 - idx * 5 };
        });
      }
    } catch (ex) {
      console.log("[DEBUG] JSON解析失败:", ex.message);
    }
  }

  // 降级：文本中提取猫名
  var names = [];
  for (var i = 0; i < cats.length; i++) {
    if (result.indexOf(cats[i].name) !== -1) names.push(cats[i].name);
  }
  return names.slice(0, 3).map(function (n, idx) {
    return { name: n, score: 85 - idx * 10 };
  });
}

/**
 * 构建猫咪描述
 */
function buildCatDescription(cat) {
  if (cat.description && cat.description.trim()) return cat.description.trim();

  var p = [cat.name || "未知"];
  if (cat.color) p.push("毛色" + cat.color);
  if (cat.status) {
    var m = { 在校: "在校", 送养: "已送养", 失踪: "失踪", 离世: "离世" };
    p.push(m[cat.status] || cat.status);
  }
  if (cat.gender) p.push(cat.gender === "公" ? "公猫" : "母猫");
  if (cat.feature) p.push("特征" + cat.feature);
  return p.join("，");
}

/**
 * 随机推荐
 */
async function fallbackSearch() {
  var c = await db.collection("Demo").count();
  var t = c.total;
  if (t === 0) return [];

  var u = {}, cats = [];
  for (var i = 0; i < Math.min(3, t); i++) {
    var r; do { r = Math.floor(Math.random() * t); } while (u[r]); u[r] = true;
  }

  var ps = Object.keys(u).map(function (s) {
    return db.collection("Demo").skip(parseInt(s)).limit(1).get();
  });
  var all = await Promise.all(ps);
  all.forEach(function (res) {
    if (res.data && res.data.length > 0) cats.push(res.data[0]);
  });

  return cats.map(function (cat) {
    return {
      name: cat.name, _id: cat._id, status: cat.status, color: cat.color || "",
      similarity: Math.round(50 + Math.random() * 40),
      imageUrl: OBS_URL_PREFIX + cat.name + "_circle.png",
    };
  });
}

/**
 * 主函数
 */
exports.main = async (event, context) => {
  var img = event.imageBase64;

  console.log("[DEBUG] ===== catSearch (qwen-vl-plus) =====");
  console.log("[DEBUG] API Key:", DASHSCOPE_API_KEY ? "有(" + DASHSCOPE_API_KEY.length + "位)" : "无");
  console.log("[DEBUG] 图片长度:", img ? img.length : 0);

  if (!img) return { success: false, message: "未收到图片", results: [] };
  if (img.length > 7 * 1024 * 1024) return { success: false, message: "图片过大", results: [] };

  // 获取所有猫咪
  var cr = await db.collection("Demo").count();
  var total = cr.total;
  if (total === 0) return { success: false, message: "暂无猫咪数据", results: [] };

  var MAX = 100, batch = Math.ceil(total / MAX), tasks = [];
  for (var i = 0; i < batch; i++)
    tasks.push(db.collection("Demo").skip(i * MAX).limit(MAX).get());
  var allRes = await Promise.all(tasks);

  var allCats = [], seen = {};
  allRes.forEach(function (r) {
    r.data.forEach(function (cat) {
      if (cat.name && !seen[cat.name]) { seen[cat.name] = true; allCats.push(cat); }
    });
  });
  console.log("[DEBUG] 猫咪:", allCats.length, "只");

  var catsWD = allCats.map(function (cat) {
    return { _id: cat._id, name: cat.name, status: cat.status, color: cat.color || "", desc: buildCatDescription(cat) };
  });

  // 调用 AI
  if (DASHSCOPE_API_KEY) {
    try {
      console.log("[DEBUG] 步骤1：识别图片...");
      var t1 = Date.now();
      var userDesc = await describeImage(img);
      console.log("[DEBUG] 识别结果:", userDesc);
      console.log("[DEBUG] 耗时:", Date.now() - t1, "ms");

      console.log("[DEBUG] 步骤2：匹配猫咪...");
      var t2 = Date.now();
      var matchedNames = await matchCats(userDesc, catsWD);
      console.log("[DEBUG] 匹配:", JSON.stringify(matchedNames));
      console.log("[DEBUG] 耗时:", Date.now() - t2, "ms");

      // 组装结果（使用 AI 返回的真实分数）
      var map = {};
      catsWD.forEach(function (c) { map[c.name] = c; });

      var results = [];
      matchedNames.forEach(function (item) {
        var c = map[item.name];
        if (c) results.push({
          _id: c._id, name: c.name, status: c.status, color: c.color,
          similarity: item.score,
          imageUrl: OBS_URL_PREFIX + c.name + "_circle.png",
        });
      });

      // 补足3只（给明显更低的分数表示不确定）
      for (var j = 0; j < catsWD.length && results.length < 3; j++) {
        var c = catsWD[j];
        if (!results.some(function (r) { return r.name === c.name; })) {
          results.push({
            _id: c._id, name: c.name, status: c.status, color: c.color,
            similarity: 65,
            imageUrl: OBS_URL_PREFIX + c.name + "_circle.png",
          });
        }
      }

      console.log("[DEBUG] 返回", results.length, "条");
      console.log("[DEBUG] 总耗时:", Date.now() - t1, "ms");
      return {
        success: true,
        message: "AI 识别完成！描述：" + userDesc,
        results: results.slice(0, 3),
        aiDescription: userDesc,
      };
    } catch (err) {
      console.error("[DEBUG] 失败:", err.message);
      var fb = await fallbackSearch();
      return { success: true, message: "AI 异常，降级推荐: " + err.message, results: fb };
    }
  }

  // 无 API Key
  var fb = await fallbackSearch();
  return { success: true, message: "未配置 API Key，随机推荐", results: fb };
};
