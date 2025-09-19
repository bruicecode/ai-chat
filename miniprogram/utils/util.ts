import CryptoJS from 'crypto-js';
import ConfigUtil from './config'

export const formatTime = (date: Date) => {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = date.getHours()
  const minute = date.getMinutes()
  const second = date.getSeconds()

  return (
    [year, month, day].map(formatNumber).join('/') +
    ' ' +
    [hour, minute, second].map(formatNumber).join(':')
  )
}

const formatNumber = (n: number) => {
  const s = n.toString()
  return s[1] ? s : '0' + s
}

export function base64Encode(str: string) {
  let CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let out = '', i = 0, len = str.length, c1, c2, c3, enc1, enc2, enc3, enc4;
  while (i < len) {
    c1 = str.charCodeAt(i++);
    c2 = str.charCodeAt(i++);
    c3 = str.charCodeAt(i++);
    enc1 = c1 >> 2;
    enc2 = ((c1 & 3) << 4) | (c2 >> 4);
    enc3 = ((c2 & 15) << 2) | (c3 >> 6);
    enc4 = c3 & 63;
    if (isNaN(c2)) {
      enc3 = enc4 = 64;
    } else if (isNaN(c3)) {
      enc4 = 64;
    }
    out += CHARS.charAt(enc1) + CHARS.charAt(enc2) + CHARS.charAt(enc3) + CHARS.charAt(enc4);
  }
  return out;
}
export function arrayBufferToBase64(buffer?: ArrayBuffer | null) {
  if (buffer == null) {
    return ''
  }
  const str = String.fromCharCode(...new Uint8Array(buffer));
  return base64Encode(str);
};
// 讯飞接口鉴权
// export function generateUrl(str: string, host: string, path: string, type: string) {
//   const APIKey = ConfigUtil.APIKey;
//   const APISecret = ConfigUtil.APISecret;
//   const date = new Date().toUTCString();
//   const tmp = `host: ${host}\ndate: ${date}\n${type} ${path} HTTP/1.1`;
//   const tmp_sha = CryptoJS.HmacSHA256(tmp, APISecret);
//   const signature = CryptoJS.enc.Base64.stringify(tmp_sha);
//   const authorization_origin = `api_key="${APIKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`;
//   const authorization = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(authorization_origin));
//   const url = `${str}${host}${path}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(host)}`;
//   return url;
// }
export function showTextToast(title: string) {
  wx.showToast({
    title: title,
    icon: "none",
    duration: 2000,
  });
}

export function sendParams(text: any, historys?: any[] | null) {
  let list = []
  if (historys == null) {
    list.push(text)
  } else {
    list = [...historys]
    list.push(text)
  }

  const messages = [{
    "role": "system",
    "content": "你是乐康医疗大模型，由北京邮电大学提供的人工智能助手，你更擅长中文和英文的对话。你会为用户提供安全，有帮助，准确的医疗回答。同时，你会拒绝一切涉及恐怖主义，种族歧视，黄色暴力等问题的回答。"
  },...list]


  return {
    "model": "BUPTmodel-72B",
    "messages": messages
  };
}
