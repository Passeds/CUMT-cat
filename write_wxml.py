import codecs

content = '''<!--index.wxml-->
<view wx:if="{{verify2}}">
  <view class="body">
    矿喵图鉴：由中国矿业大学学生发起，查猫功能已转移到公众号，请移步公众号查看～
  </view>
</view>
<view wx:if="{{verify1}}">

  <!-- 顶部操作区 -->
  <view class="header-container">
    <navigator class="search-bar" url="/pages/search/search">
      <text class="search-icon">🔍</text>
      <text class="search-placeholder">搜索文字或名称...</text>
    </navigator>
    <navigator class="ai-button" url="/pages/catSearch/catSearch" open-type="switchTab">
      <view class="ai-icon">📷</view>
    </navigator>
  </view>

  <!-- 公告栏 -->
  <view class="announcement-bar" wx:if="{{announcementText || isAdministrator}}" bindlongpress="adminManageAnnouncement">
    <text class="announcement-text">📢 {{announcementText || '暂无公告 (管理员长按管理)'}}</text>
  </view>

  <!-- 导航栏 -->
  <view class="navbar">
    <text wx:for="{{navbar}}" data-idx="{{index}}" class="item {{currentTab==index ? 'active' : ''}}" wx:key="unique" bindtap="navbarTap">{{item}}</text>
  </view>

  <!-- 在校 -->
  <view hidden="{{currentTab!==0}}">
    <!-- 分组卡片开始 -->
    <view class="list-container">
      <navigator url="/pages/all/all" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/huihui.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">所有猫咪</text>
          <text class="cat-desc">查看校园所有常驻猫咪</text>
        </view>
      </navigator>

      <navigator url="/pages/colors/colors?classification=玳瑁及三花" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/山花.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">三花和玳瑁</text>
          <text class="cat-desc">招财猫的小伙伴们</text>
        </view>
      </navigator>

      <navigator url="/pages/colors/colors?classification=橘猫及橘白" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/黄小孙女.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">橘猫和橘白</text>
          <text class="cat-desc">大橘为重的人生</text>
        </view>
      </navigator>

      <navigator url="/pages/colors/colors?classification=纯色" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/薏米.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">纯色</text>
          <text class="cat-desc">黑白黄的纯粹</text>
        </view>
      </navigator>

      <navigator url="/pages/colors/colors?classification=奶牛" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/英杰.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">奶牛</text>
          <text class="cat-desc">黑白警长的日常</text>
        </view>
      </navigator>

      <navigator url="/pages/colors/colors?classification=狸花" class="cat-list-item">
        <image lazy-load='true' class='cat-avatar' src="/pages/images/大狸.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">狸花</text>
          <text class="cat-desc">神秘的虎纹战士</text>
        </view>
      </navigator>
    </view>
    <!-- 分组卡片结束 -->

    <view class="notice-card">
      <view class="notice-text">🧸 在校遇见流浪猫咪，温柔善待即可，科学投喂更暖心~</view>
      <view class="notice-text">✅ 可投喂：专用猫粮、无盐水煮鸡胸肉、水煮鱼肉、零食</view>
      <view class="notice-text">❌ 禁投喂：巧克力、葡萄、洋葱等食物，极易危害健康</view>
      <view class="notice-text">❌ 少投喂：人类饭菜、火腿肠、普通牛奶，易成肠胃不适</view>
      <view class="notice-text" style="margin-top: 16rpx; font-weight: 500; text-align: center; color: #D98748;">善意有度，理性关爱，一起守护毛孩子 🐱</view>
    </view>
  </view>

  <!-- 毕业 -->
  <view hidden="{{currentTab!==1}}">
    <view wx:if="{{fostered_cat.length === 0}}" class="empty-tip">暂无毕业/送养的猫咪，去看看其他的吧～</view>
    <view class="list-container" wx:if="{{fostered_cat.length > 0}}">
      <navigator block wx:for="{{fostered_cat}}" wx:key="_id" url="/pages/catDetail/catDetail?_id={{item._id}}" class="cat-list-item" bindlongpress='editCat' data-_id="{{item._id}}">
        <image lazy-load='true' class='cat-avatar' src="{{url}}{{item.name}}_circle.png?t={{cacheT}}" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">{{item.name}}</text>
        </view>
      </navigator>
    </view>
  </view>

  <!-- 休学 -->
  <view hidden="{{currentTab!==2}}">
    <view wx:if="{{unknown_cat.length === 0}}" class="empty-tip">暂无休学/失踪的猫咪，去看看其他的吧～</view>
    <view class="list-container" wx:if="{{unknown_cat.length > 0}}">
      <navigator block wx:for="{{unknown_cat}}" wx:key="_id" url="/pages/catDetail/catDetail?_id={{item._id}}" class="cat-list-item" bindlongpress='editCat' data-_id="{{item._id}}">
        <image lazy-load='true' class='cat-avatar' src="{{url}}{{item.name}}_circle.png?t={{cacheT}}" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">{{item.name}}</text>
        </view>
      </navigator>
    </view>
  </view>

  <!-- 喵星 -->
  <view hidden="{{currentTab!==3}}">
    <view wx:if="{{dead_cat.length === 0}}" class="empty-tip">暂无去喵星的猫咪记录，去看看其他的吧～</view>
    <view class="list-container" wx:if="{{dead_cat.length > 0}}">
      <navigator block wx:for="{{dead_cat}}" wx:key="_id" url="/pages/catDetail/catDetail?_id={{item._id}}" class="cat-list-item" bindlongpress='editCat' data-_id="{{item._id}}">
        <image lazy-load='true' class='cat-avatar' src="{{url}}{{item.name}}_circle.png" mode='aspectFill'></image>
        <view class="cat-info">
          <text class="cat-name-title">{{item.name}}</text>
        </view>
      </navigator>
    </view>
  </view>
</view>
'''
with codecs.open('pages/index/index.wxml', 'w', 'utf-8') as f:
    f.write(content)
