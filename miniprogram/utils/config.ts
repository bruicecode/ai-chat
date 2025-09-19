class ConfigUtil{
    //讯飞服务
    static APPID = '5ed4bc88'
    // static APISecret = 'ee534b6b4fdb0869491c9a8f06eafa20'
    // static APIKey = '0fc7a3d901b8054833a4c49516a82b03'
    // //大模型
    // static Host = "spark-api.xf-yun.com";
    // static Path = '/v4.0/chat'

    // OpenAI 格式服务
    static SecretKey = 'sk-yjEVJY2vKAlJnuPJfcMzsRJmC3vtZsy33tKC27EkuoBQUd4K' // 在这里填入你的 KEY
    static ChatHost = "http://10.3.242.26:8073"; // 如果使用代理，请更改此处地址
    static ChatPath = '/v1/chat/completions'
    
    //流式语音听写
    static SpeechHost = 'iat-api.xfyun.cn'
    static SpeechPath = '/v2/iat'
  
    //讯飞语音听写 请求参数
    static speechParams = {
      common: {
        app_id: ConfigUtil.APPID,
      },
      business: {
        language: "zh_cn",
        domain: "iat",
        accent: "mandarin",
        vad_eos: 1000 * 60,
        dwa: "wpgs",
      },
      data: {
        status: 0,
        format: "audio/L16;rate=16000",
        encoding: "raw",
      },
    };
}
export default ConfigUtil;