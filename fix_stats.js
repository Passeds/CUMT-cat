const fs = require('fs');
let content = fs.readFileSync('pages/statistics/statistics.js', 'utf8');
content = content.replace(/wx\.cloud\.database\(\)\.collection\("Demo"\)\.where\(\s*\{\s*status:\s*"½¡¿µ",?\s*\},\s*\{\s*limit:\s*200\s*\},?\s*\)/g, 'wx.cloud.database().collection("Demo").where({status: "½¡¿µ"}).limit(200).get()');
content = content.replace(/res\.result/g, 'res.data');
fs.writeFileSync('pages/statistics/statistics.js', content, 'utf8');
