// pages/components/top-bar/top-bar.ts
Component({

  /**
   * 组件的属性列表
   */
  properties: {
     title:String
  },

  /**
   * 组件的初始数据
   */
  data: {
    statusBarHeight: 0,
    titleBarHeight: 0,
  },
  lifetimes:{
    attached(){
      const res = wx.getSystemInfoSync();
      const statusBarHeight = res.statusBarHeight
      this.setData({
        statusBarHeight: statusBarHeight,
        titleBarHeight: 50,
      })
    }
  },
})