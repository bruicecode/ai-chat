import * as utils from '../../utils/util'
import ConfigUtil from '../../utils/config'
import { requestAnimationFrame } from '../../miniprogram_npm/@vant/weapp/lib/common/utils';
const app = getApp()
Page({

  /**
   * 页面的初始数据
   */
  data: {
    scrollHeight: 0,
    isAnswer: false,//是否正在吐字
    isLock: false,//true：不追加历史记录
    sendState: 0,//0:初始状态 1:等待中 2:开始吐字
    lastUpdateTime: 0,
    answer: {},//当前towxml显示内容
    indexData: {} as any,//记录列表特殊数据
    cacheAnswer: '',//当前需要显示的文本
    scrollIntoView: '',//需要滑动到view的id
    socketQueue: [] as any[],//当前消息队列
    messages: [] as any[],//总消息列表
    historys: [] as any[],//历史记录，传入模型，用于上下文
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad() {
    const res = wx.getSystemInfoSync();
    const statusBarHeight = res.statusBarHeight
    const safeAreaInsetBottom = res.screenHeight - res.safeArea.bottom;
    this.setData({
      scrollHeight: res.screenHeight - 105 - statusBarHeight - safeAreaInsetBottom
    })
    
  },
  //消息发送
  onClickSend(event: any) {
    if(this.data.sendState!=0){
       return
    }
    console.log('event=', event)
    const { value, imgUrl } = event.detail
    let list = [...this.data.messages]
    let text: any = { "role": "user", "content": value, "imgUrl": imgUrl }
    list.push(text)
    list.push({ "role": "assistant", "content": "" })
    this.data.historys.push(text)
    console.log('list=', list)
    const id = `data-${this.data.messages.length - 1}`
    this.setData({
      messages: list,
      sendState: 1,
      answer: '',
      cacheAnswer: '',
      scrollIntoView: id
    })
    this.requestChatCompletions(value)
  },
//处理消息
proMessage() {
  const { isAnswer, socketQueue, cacheAnswer, sendState, messages, answer } = this.data
  if (socketQueue.length == 0) {
    this.data.isAnswer = false
    //吐字结束
    if (sendState == 0) {
      const id = `data-${this.data.messages.length - 1}`
      const lastIndex = messages.length - 1;
      const bean = messages[lastIndex]
      bean.content = answer
      this.setData({
        [`messages[${lastIndex}]`]: bean,
        scrollIntoView: id
      });
      if (cacheAnswer != '' && !this.data.isLock) {
        this.data.historys.push({ 'role': 'assistant', 'content': cacheAnswer })
      }
      console.log('一轮对话结束')
    }
    return
  }
  if (isAnswer) {
    return
  }
  this.data.isAnswer = true;
  let startIndex = cacheAnswer.length;// 字符截取开始位置
  let item = socketQueue.shift()
  let text
  let currentLength
  if (item != undefined) {
    text = cacheAnswer + item
    currentLength = item.length
  } else {
    text = cacheAnswer
    currentLength = 1
  }
  console.log('socketQueue=', socketQueue.length, 'text=', text)
  this.showTypingEffect(startIndex, text, currentLength)
  this.data.cacheAnswer = cacheAnswer.concat(item)
},
//根据返回数据开始吐字
showTypingEffect(startIndex: number, answer: string, currentLength: number) {
  const framesPerLetter = 10;
  let count = Math.ceil(currentLength / framesPerLetter);
  let frameCount = 0
  const displayNextLetter = () => {
    if (frameCount > count) {
      this.proMessage()
      return
    }
    let endIndex
    if (frameCount === 0) {
      endIndex = startIndex + 1 + framesPerLetter;
    } else {
      endIndex = startIndex + 1 + framesPerLetter * frameCount;
    }
    if (endIndex > answer.length) {
      endIndex = answer.length + 2
    }
    const content = answer.slice(0, endIndex)
    let result = app.towxml(content, 'markdown', {
      base: 'www.baidu.cn',
      events: {
        tap: (e: any) => {
          console.log('e', e);
          let attrs = e.currentTarget.dataset.data.attrs
          if (attrs.href!=undefined) {
            if(attrs.href.startsWith('tel:')){
              wx.makePhoneCall({
                phoneNumber: attrs.href.substring(4),
              })
              return
            }
            if(attrs.href.startsWith('http')){
              
            }
          }
        }
      }
    });
    const lastTime = this.data.lastUpdateTime
    const currentTime = Date.now()
    if (lastTime == 0 || currentTime - lastTime > 100) {
      const id = `data-${this.data.messages.length - 1}`
      this.setData({
        answer: result,
        scrollIntoView: id
      });
      this.data.lastUpdateTime = currentTime
    } else {
      this.setData({
        answer: result
      });
    }
    requestAnimationFrame(displayNextLetter);
    frameCount++
  };
  this.data.isAnswer = false
  requestAnimationFrame(displayNextLetter);
},
// request api
requestChatCompletions(str:string){
  const that = this
  let text = { "role": "user", "content": str }
  const data = utils.sendParams(text, that.data.historys)
  wx.request({
    url: ConfigUtil.ChatHost + ConfigUtil.ChatPath,
    data: data,
    method: 'POST',
    header: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ConfigUtil.SecretKey}`
    },
    success: function (res:any) {
      console.log(res)
      if (res.statusCode === 200) {
        const result = res.data
        if(result.choices && result.choices.length > 0){
          const content = result.choices[0].message.content
          that.data.socketQueue.push(content)
          that.proMessage()
        }else{
          that.data.socketQueue.push('抱歉，模型返回了非预期的格式。')
          that.proMessage()
        }
      } else {
        that.data.socketQueue.push(`请求失败，状态码：${res.statusCode}`)
        that.proMessage()
      }
      that.setData({
        sendState: 0
      })
    },
    fail: function (err) {
      console.log(err)
      that.data.socketQueue.push('请求失败，请检查网络或配置。')
      that.proMessage()
      that.setData({
        sendState: 0
      })
    }
  })
},
//socket链接
// connectWebsocket(str: string) {
//   const that = this
//   let isFirst = false;//首条非空数据
//   const socketTask = wx.connectSocket({
//     url: utils.generateUrl('wss://', ConfigUtil.Host, ConfigUtil.Path, 'GET'),
//     success(res) {
//       console.log('连接成功', res)
//     },
//     fail(err) {
//       console.log(err)
//       that.setData({
//         sendState: 0
//       })
//     }
//   });
//   socketTask.onOpen(function () {
//     let text = { "role": "user", "content": str }
//     console.log('onOpen 发送数据 text=', text)
//     socketTask.send({
//       data: JSON.stringify(utils.sendParams(text, that.data.historys))
//     })
//   })
//   socketTask.onMessage(function (res: any) {
//     console.log(res.data)
//     const result = JSON.parse(res.data)
//     let code=result.header.code
//     if (code != 0) {
//       that.setData({
//         sendState: 0
//       })
//       that.data.socketQueue.push(result.header.message)
//       that.proMessage()
//       return
//     }

//     let status = result.payload.choices.status
//     let text=result.payload.choices.text[0].content
//     if (text != undefined) {
//       isFirst = true
//     }
//     if (isFirst) {//首条非空数据
//       that.setData({
//         sendState: 2
//       })
//     }
//     if (status == 2) {//最后一条数据
//       that.setData({
//         sendState: 0
//       })
//     }
//     if (text != undefined) {
//       that.data.socketQueue.push(text)
//       that.proMessage()
//     }
//   })
//   socketTask.onError(function (res) {
//     console.log('onError=', res)
//   })
//   socketTask.onClose((res) => {
//     console.log('onClose', res)
//     that.setData({
//       sendState: 0
//     })
//   })

// },


  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {

  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  }
})