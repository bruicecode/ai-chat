import * as utils from '../../../utils/util';
import ConfigUtil from '../../../utils/config';

let recorderManager: any;
let socketTask: any;
let resultText = "";
let resultTextTemp = "";
let windowInfo: any;
Component({

  /**
   * 组件的属性列表
   */
  properties: {
    color: String,
    sendState: {
      type: Number,
      value: -1,
      observer() {
        this.setData({
          color: 'transparent'
        })
      }
    },
  },

  /**
   * 组件的初始数据
   */
  data: {
    inputBottom: 0,
    safeBottom: 0,
    value: '',
    color: 'transparent',
    imgUrl: '',
    isSpeech: false,//切换 语音录入/文字录入
    recStatus: 0,// 0:默认状态 1:开始录音 2:结束录音
    isOverrun: false,//强制中断 结束
    wavys: [] as any[],
  },
  lifetimes: {
    attached() {
      windowInfo = wx.getSystemInfoSync();
      const safeAreaInsetBottom = windowInfo.screenHeight - windowInfo.safeArea.bottom;
      this.setData({
        safeBottom: safeAreaInsetBottom
      }
      )
      this.initWaveBars()
    },
    detached() {
      if (recorderManager) {
        recorderManager.stop()
      }
      if (socketTask) {
        socketTask.close()
      }
    }
  },
  /**
   * 组件的方法列表
   */
  methods: {
    onClickSend() {
      const value = this.data.value
      if (value == '' || this.properties.sendState != 0) {
        return
      }
      this.triggerEvent('onClickSend', { value: value});
      this.setData({
        value: '',
      })
    },
    onFocus(event: any) {
      let height = event?.detail?.height || 0
      this.setData({
        inputBottom: height
      });
    },

    onBlur() {
      // 当输入框失去焦点时，恢复输入框位置
      this.setData({
        inputBottom: 0
      });
    },
    onInput(event: any) {
      const value = event.detail.value
      this.setData({
        value: value,
      })
    },
    onChangeType() {
      let isSpeech = !this.data.isSpeech
      this.setData({
        isSpeech: isSpeech,
      })
    },
    //移动事件
    onTouchMove(event: any) {
      console.log('onTouchMove')
      if (this.data.recStatus == 0) {
        return
      }
      let currentY = event.touches[0].pageY
      let contentY = windowInfo.screenHeight - windowInfo.statusBarHeight - 45
      if (contentY - currentY > 100) {
        this.setData({
          isOverrun: true,
          color: '#ff0000'
        })
      } else {
        this.setData({
          isOverrun: false,
          color: '#0066ff'
        })
      }
    },
    //结束事件
    onTouchEnd() {
      console.log('onTouchEnd')
      this.stopRecording()
    },
    //开始事件
    async onTouchStart() {
      console.log('onTouchStart sendState=', this.properties.sendState)
      if (this.properties.sendState != 0) {
        return
      }
      const settings: any = await this.getSettingSync()
      const record = settings.authSetting['scope.record']
      if (record == undefined || !record) {
        wx.authorize({ scope: 'scope.record' });
        return
      }
      this.startRecording()
    },
    arrayBufferToBase64(buffer: ArrayBuffer) {
      const binary = String.fromCharCode(...new Uint8Array(buffer));
      return wx.getFileSystemManager().readFileSync(binary, 'base64');
    },
    //发送的数据
    sendMess(isLastFrame: boolean, frameBuffer?: ArrayBuffer | null) {
      return JSON.stringify({
        data: {
          status: isLastFrame ? 2 : 1,
          format: "audio/L16;rate=16000",
          encoding: "raw",
          audio: utils.arrayBufferToBase64(frameBuffer)
        }
      })
    },
    //开始录音
    startRecording() {
      this.initRecorderManager()
      const options: any = {
        duration: 60 * 1000,
        sampleRate: 16000,
        numberOfChannels: 1,
        format: 'PCM',
        frameSize: 2
      }
      recorderManager.start(options)
      this.setData({
        talking: true,
        color: '#0066ff',
        recStatus: 1
      })
      this.connectWebsocket()
    },
    //结束录音
    stopRecording(recStatus: number = 2) {
      this.setData({
        recStatus: recStatus,
        color: 'transparent',
      })
      if (recorderManager) {
        recorderManager.stop()
      }
      if (this.data.isOverrun && socketTask) {
        socketTask.close()
      }
    },
    //socket链接  实时音频听写
    connectWebsocket() {
      const that = this
      socketTask = wx.connectSocket({
        url: utils.generateUrl('wss://', ConfigUtil.SpeechHost, ConfigUtil.SpeechPath, 'GET'),
        success(res) {
          console.log('连接成功', res)
        },
        fail(err) {
          console.log(err)
        }
      });
      socketTask.onOpen(function () {
        console.log('onOpen')
        socketTask.send({ data: JSON.stringify(ConfigUtil.speechParams) })
      })
      socketTask.onMessage(function (res: any) {
        console.log(res.data)
        if (that.data.isOverrun) {
          return
        }
        that.renderResult(res.data)
      })
      socketTask.onError(function (res: any) {
        console.log('onError=', res)
        recorderManager.stop()
      })
      socketTask.onClose((res: any) => {
        console.log('onClose', res)
        this.stopRecording(0)
      })

    },
    // 初始化录音管理器
    initRecorderManager() {
      if (recorderManager) {
        return
      }
      recorderManager = wx.getRecorderManager()
      let lastTime = 0
      recorderManager.onStart(() => {
        console.log('recorder start recStatus=', this.data.recStatus);
        if (this.data.recStatus == 2) {
          this.data.isOverrun = true
          this.stopRecording()
        }
      });
      recorderManager.onPause(() => {
        console.log('recorder pause');
      });
      recorderManager.onStop((res: any) => {
        console.log('recorder stop', res);
      });
      recorderManager.onFrameRecorded((res: any) => {
        const { isLastFrame, frameBuffer } = res
        if (this.data.isOverrun) {
          return
        }
        let currentTime = new Date().getTime()
        let isLast = this.data.recStatus == 2 ? true : isLastFrame
        console.log('recStatus=', this.data.recStatus, 'time=', currentTime - lastTime)
        socketTask.send({ data: this.sendMess(isLast, frameBuffer) })
        const volume = this.calculateVolume(frameBuffer);
        this.updateWaveBars(volume);
        lastTime = currentTime
      })
    },
    // 识别结束
    renderResult(resultData: any) {
      let jsonData = JSON.parse(resultData);
      if (jsonData.data && jsonData.data.result) {
        let data = jsonData.data.result;
        let str = "";
        let ws = data.ws;
        for (let i = 0; i < ws.length; i++) {
          str = str + ws[i].cw[0].w;
        }
        // 开启wpgs会有此字段(前提：在控制台开通动态修正功能)
        // 取值为 "apd"时表示该片结果是追加到前面的最终结果；取值为"rpl" 时表示替换前面的部分结果，替换范围为rg字段
        if (data.pgs) {
          if (data.pgs === "apd") {
            // 将resultTextTemp同步给resultText
            resultText = resultTextTemp;
          }
          // 将结果存储在resultTextTemp中
          resultTextTemp = resultText + str;
        } else {
          resultText = resultText + str;
        }
        //识别最后一块结果
        if (jsonData.data.status == 2) {
          if (resultText) {
            this.triggerEvent('onClickSend', { value: resultText });
            resultText = ''
          } else {
            utils.showTextToast('未识别到文字')
          }
          this.data.isOverrun = true
          this.stopRecording(0)
        }
      }
    },
    // 初始化波动柱的样式
    initWaveBars() {
      const waveBars = [];
      const barCount = 30; // 波动柱数量
      for (let i = 0; i < barCount; i++) {
        waveBars.push({ height: 5, });
      }
      this.setData({ wavys: waveBars });
    },
    generateRandomNumber(min: number, max: number) {
      // 控制偏向3和25的因子
      const factor = 3;
      // 生成一个 0 到 1 之间的随机数
      const randomValue = Math.random();
      // 使用一个指数公式，偏向生成靠近3的随机数时，产生更小的变化
      let adjustedRandomValue = Math.pow(randomValue, factor);
      // 根据随机值的调整范围来决定生成的随机数
      const randomNumber = Math.floor(min + (max - min) * adjustedRandomValue);
      return randomNumber;
    },
    // 计算音量并归一化到 5-25 范围
    calculateVolume(frameBuffer: ArrayBuffer) {
      let sum = 0;
      const dataView = new DataView(frameBuffer);
      for (let i = 0; i < dataView.byteLength; i += 2) {
        const value = dataView.getInt16(i, true);
        sum += Math.abs(value);
      }
      const normalizedVolume = Math.min(25, Math.max(5, sum / dataView.byteLength / 256 * 25));
      return normalizedVolume;
    },
    // 根据音量更新波动柱的高度和动画时间
    updateWaveBars(volume: number) {
      const newWaveBars = this.data.wavys.map(bar => {
        const height = this.generateRandomNumber(3, volume);
        const tranDuration = `${Math.max(0.1, 0.5 - volume / 70)}s`;
        return { ...bar, height, tranDuration };
      });
      this.setData({ waveBars: newWaveBars });
    },
    getSettingSync() {
      return new Promise((resolve, reject) => {
        wx.getSetting({
          success: function (res) {
            resolve(res);
          },
          fail: function (err) {
            reject(err);
          }
        });
      });
    }

  }
})