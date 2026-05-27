/**
 * 辅助云函数：分批生成猫咪文本描述
 *
 * 每次处理 20 只（微信云函数最大 60 秒），分 4 次跑完 63 只。
 *
 * 使用：
 *   第1次: {}            → 处理前 20 只
 *   第2次: {"skip":20}   → 处理 21-40
 *   第3次: {"skip":40}   → 处理 41-60
 *   第4次: {"skip":60}   → 处理 61-63
 */
const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || "";
const DASHSCOPE_API_URL =
  "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const OBS = "https://zheng-641f.obs.cn-east-3.myhuaweicloud.com/image/";
const BATCH_SIZE = 20;

function callQwen(imgUrl, prompt) {
  var https = require("https"), url = require("url");
  var body = JSON.stringify({
    model: "qwen-vl-plus",
    messages: [{ role: "user", content: [
      { type: "image_url", image_url: { url: imgUrl } },
      { type: "text", text: prompt }
    ]}],
    temperature: 0.5, max_tokens: 200,
  });
  var p = url.parse(DASHSCOPE_API_URL);
  return new Promise(function (ok, fail) {
    var r = https.request({
      hostname: p.hostname, path: p.path, method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + DASHSCOPE_API_KEY, "Content-Length": Buffer.byteLength(body) },
      timeout: 30000,
    }, function (res) {
      var b = "";
      res.on("data", function (c) { b += c; });
      res.on("end", function () {
        try {
          var d = JSON.parse(b);
          if (res.statusCode !== 200) fail(new Error("API " + res.statusCode + ": " + (d.error ? d.error.message : b.substring(0,100))));
          else ok(d.choices[0].message.content.trim());
        } catch (e) { fail(new Error("解析失败: " + b.substring(0,100))); }
      });
    });
    r.on("error", fail);
    r.on("timeout", function () { r.destroy(); fail(new Error("超时")); });
    r.write(body); r.end();
  });
}

exports.main = async (event) => {
  if (!DASHSCOPE_API_KEY) return { success: false, message: "请配 DASHSCOPE_API_KEY" };

  var skip = event.skip || 0;
  var limit = event.limit || BATCH_SIZE;

  var cr = await db.collection("Demo").count();
  var total = cr.total;
  if (total === 0) return { success: false, message: "无数据" };

  // 获取所有猫
  var MAX = 100, batch = Math.ceil(total / MAX), tasks = [];
  for (var i = 0; i < batch; i++)
    tasks.push(db.collection("Demo").skip(i * MAX).limit(MAX).get());
  var allRes = await Promise.all(tasks);

  var cats = [];
  allRes.forEach(function (r) {
    r.data.forEach(function (c) {
      if (c.name && !cats.some(function (x) { return x.name === c.name; })) cats.push(c);
    });
  });

  // 切片
  var slice = cats.slice(skip, skip + limit);
  console.log("总计 " + cats.length + " 只，本批处理 " + slice.length + " 只（" + (skip+1) + "-" + (skip+slice.length) + "）");

  var ok = 0, fail = 0;
  for (var i = 0; i < slice.length; i++) {
    var cat = slice[i];
    var img = OBS + encodeURIComponent(cat.name) + "_circle.png";
    var num = skip + i + 1;

    try {
      var desc = await callQwen(img, "用80字左右描述这只猫的外貌特征：毛色花纹、体型、面部特征、明显标记。只返回描述文本。");
      await db.collection("Demo").doc(cat._id).update({ data: { description: desc } });
      ok++;
      console.log("[" + num + "/" + cats.length + "] " + cat.name + " ✓ " + desc);
    } catch (err) {
      fail++;
      console.log("[" + num + "/" + cats.length + "] " + cat.name + " ✗ " + err.message);
    }
    await new Promise(function (r) { setTimeout(r, 200); });
  }

  var next = skip + slice.length;
  var finished = next >= cats.length;
  console.log("===== 本批完成：成功" + ok + " 失败" + fail + " =====");

  return {
    success: true,
    ok: ok, fail: fail,
    finished: finished,
    nextSkip: finished ? null : next,
    message: finished
      ? "全部完成！" + ok + "/" + fail
      : "本批完成，下次传入 {\"skip\":" + next + "} 继续",
  };
};
