const MAX_SIDE = 1280;
const MIN_SIZE_KB = 50;
const MAX_SIZE_KB = 200;

const waitForImageInfo = (imagePath) =>
  new Promise((resolve, reject) => {
    wx.getImageInfo({ src: imagePath, success: resolve, fail: reject });
  });

const waitForCanvasNode = (component, canvasSelector) =>
  new Promise((resolve, reject) => {
    const query = wx.createSelectorQuery().in(component);
    query
      .select(canvasSelector)
      .fields({ node: true, size: true })
      .exec((results) => {
        const node = results && results[0] && results[0].node;
        if (!node) {
          reject(new Error("Canvas node not found"));
          return;
        }
        resolve(node);
      });
  });

const waitForFileSize = (filePath) =>
  new Promise((resolve, reject) => {
    wx.getFileInfo({
      filePath,
      success: (res) => resolve(res.size),
      fail: reject,
    });
  });

const renderCanvasToTempFile = (
  canvas,
  width,
  height,
  fileType,
  quality,
  component,
) =>
  new Promise((resolve, reject) => {
    wx.canvasToTempFilePath(
      {
        canvas,
        fileType,
        quality,
        destWidth: width,
        destHeight: height,
        success: (res) => resolve(res.tempFilePath),
        fail: reject,
      },
      component,
    );
  });

const drawImage = (canvas, imagePath, width, height) =>
  new Promise((resolve, reject) => {
    const ctx = canvas.getContext("2d");
    canvas.width = width;
    canvas.height = height;
    const image = canvas.createImage();
    image.onload = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      resolve();
    };
    image.onerror = reject;
    image.src = imagePath;
  });

const getBestCanvasSize = (width, height) => {
  const maxSide = Math.max(width, height);
  if (maxSide <= MAX_SIDE) {
    return { width, height };
  }
  const ratio = MAX_SIDE / maxSide;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
};

const compressImage = async (
  canvasSelector,
  imagePath,
  fileType,
  component,
) => {
  // 1. 如果自带直接用微信原生压缩，速度更快而且不会膨胀
  return new Promise((resolve, reject) => {
    wx.compressImage({
      src: imagePath,
      quality: 80, // 从 0 到 100
      success: (res) => {
        resolve(res.tempFilePath);
      },
      fail: (err) => {
        // 如果原生压缩失败了返回原图
        console.warn("微信原生 compressImage 失败，返回原图", err);
        resolve(imagePath);
      },
    });
  });
};

const getObsUploadConfig = async (objectKey) => {
  if (!objectKey || typeof objectKey !== "string" || objectKey.trim() === "") {
    throw new Error("getObsUploadConfig: objectKey 不能为空");
  }

  const fullPath = objectKey.startsWith("image/")
    ? objectKey
    : `image/${objectKey}`;
  console.log("[getObsUploadConfig] 即将请求凭证，fileName:", fullPath);

  const response = await new Promise((resolve, reject) => {
    wx.request({
      url: "https://obs-signer-gzerpvdhec.cn-hangzhou.fcapp.run",
      method: "POST",
      header: {
        "content-type": "application/json",
      },
      data: {
        fileName: fullPath,
      },
      success: resolve,
      fail: reject,
    });
  });

  const payload =
    typeof response.data === "string"
      ? JSON.parse(response.data || "{}")
      : response.data;
  console.log(
    "[getObsUploadConfig] 云函数返回的原始 payload:",
    JSON.stringify(payload),
  );

  if (payload.error) {
    // 如果有 debugInfo，打印出来
    if (payload.debugInfo) {
      console.error("诊断信息:", payload.debugInfo);
    }
    throw new Error("OBS upload auth is invalid: " + JSON.stringify(payload));
  }

  return {
    host: payload.host,
    key: payload.key,
    policy: payload.policy,
    signature: payload.signature,
    accessKeyId: payload.accessKeyId
      ? payload.accessKeyId.trim()
      : payload.accessKeyId,
  };
};

const uploadToObs = async (filePath, objectKey) => {
  // 在请求上传凭证前先校验文件大小
  const fileInfo = await new Promise((resolve, reject) => {
    wx.getFileInfo({
      filePath: filePath,
      success: resolve,
      fail: reject,
    });
  });

  const sizeKb = fileInfo.size / 1024;
  if (sizeKb > 5000) {
    wx.showToast({
      title: "图片过大(超过5000KB)，请重新选择",
      icon: "none",
      duration: 3000,
    });
    throw new Error("FILE_TOO_LARGE");
  }

  const auth = await getObsUploadConfig(objectKey);

  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: auth.host,
      filePath: filePath,
      name: "file",
      formData: {
        key: auth.key,
        AccessKeyId: auth.accessKeyId,
        policy: auth.policy,
        signature: auth.signature,
        "x-obs-acl": "public-read",
      },
      success: (res) => {
        if (res.statusCode === 200 || res.statusCode === 204) {
          // 直接返回含 http 的绝对完整链接 (由于 host 里没带最后的 / ，这里主动补上)
          resolve(`${auth.host}/${auth.key}`);
        } else {
          console.error("OBS Error Response Data:", res.data);
          reject(
            new Error(
              `Upload failed with status code ${res.statusCode}. OBS Response: ${res.data}`,
            ),
          );
        }
      },
      fail: reject,
    });
  });
};

module.exports = {
  compressImage,
  uploadToObs,
};
