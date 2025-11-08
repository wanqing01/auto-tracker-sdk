# 无痕埋点SDK

一款功能完整的前端埋点SDK，支持数据监控、性能监控和异常监控，采用无痕埋点技术自动收集用户行为数据。

## 功能特性

### 📊 数据监控
- **PV追踪**: 自动记录页面浏览量
- **UV追踪**: 基于用户ID和会话ID识别独立访客
- **停留时间**: 精确计算用户在页面的停留时间
- **入口分析**: 自动识别用户访问来源（直接访问、搜索引擎、外链等）
- **交互行为**: 自动追踪用户点击、滚动等行为

### ⚡ 性能监控
- **首屏加载时间**: 监控FCP（First Contentful Paint）
- **白屏时间**: 计算页面白屏持续时间
- **核心Web指标**: 支持LCP、FID、CLS等关键性能指标
- **资源加载**: 监控静态资源下载时间和大小
- **页面渲染**: 追踪DOM解析和页面完全加载时间
- **TTFB**: 监控首字节响应时间

### 🚨 异常监控
- **JavaScript异常**: 自动捕获运行时错误和未处理异常
- **资源加载失败**: 监控图片、脚本、样式表等资源加载错误
- **Promise异常**: 捕获未处理的Promise rejection
- **样式丢失**: 检测CSS加载失败和页面无样式状态

## 快速开始

### 安装

```bash
npm install auto-tracker-sdk
```

### 基础用法

```javascript
import AutoTracker from 'auto-tracker-sdk';

// 初始化SDK
const tracker = new AutoTracker({
  appId: 'your-app-id',
  endpoint: 'https://your-api.com/track',
  userId: 'user-123', // 可选
  enableDataTracking: true,
  enablePerformanceTracking: true,
  enableErrorTracking: true
});

// 启动追踪
tracker.init();
```

### 便捷安装方式

```javascript
import { install } from 'auto-tracker-sdk';

// 自动初始化
const tracker = install({
  appId: 'your-app-id',
  endpoint: 'https://your-api.com/track'
});
```

### HTML直接引入

```html
<script src="path/to/auto-tracker-sdk/dist/index.js"></script>
<script>
  const tracker = AutoTracker.install({
    appId: 'your-app-id',
    endpoint: 'https://your-api.com/track'
  });
</script>
```

## 配置选项

```typescript
interface TrackerConfig {
  appId: string;                    // 应用ID（必需）
  endpoint: string;                 // 数据上报接口（必需）
  userId?: string;                  // 用户ID
  enableDataTracking?: boolean;     // 启用数据监控（默认true）
  enablePerformanceTracking?: boolean; // 启用性能监控（默认true）
  enableErrorTracking?: boolean;    // 启用异常监控（默认true）
  sampleRate?: number;             // 采样率 0-1（默认1.0）
  maxEvents?: number;              // 队列最大事件数（默认100）
  flushInterval?: number;          // 发送间隔ms（默认5000）
}
```

## API文档

### 基础方法

```javascript
// 初始化SDK
tracker.init();

// 手动发送自定义事件
tracker.track('button_click', {
  buttonName: '购买按钮',
  price: 99.99
});

// 设置用户ID
tracker.setUserId('new-user-id');

// 手动收集性能数据
tracker.collectPerformance();

// 手动报告错误
tracker.reportError(new Error('自定义错误'), {
  context: 'checkout_process'
});

// 立即发送所有待发送事件
await tracker.flush();

// 获取SDK状态
const status = tracker.getStatus();

// 销毁SDK
tracker.destroy();
```

### 数据格式

#### 数据监控事件
```javascript
{
  type: 'pv' | 'click' | 'stay' | 'entrance',
  timestamp: 1699123456789,
  userId: 'user-123',
  sessionId: 'session-abc',
  url: 'https://example.com/page',
  referrer: 'https://google.com',
  userAgent: 'Mozilla/5.0...',
  data: {
    // 事件特定数据
  }
}
```

#### 性能监控事件
```javascript
{
  type: 'performance',
  timestamp: 1699123456789,
  userId: 'user-123',
  sessionId: 'session-abc',
  url: 'https://example.com/page',
  metrics: {
    fcp: 1200,        // 首屏加载时间
    lcp: 2500,        // 最大内容绘制
    fid: 50,          // 首次输入延迟
    cls: 0.1,         // 累积布局偏移
    ttfb: 300,        // 首字节时间
    domReady: 1800,   // DOM就绪时间
    loadComplete: 3000, // 页面完全加载
    whiteScreen: 800,  // 白屏时间
    resourceTiming: [] // 资源加载详情
  }
}
```

#### 异常监控事件
```javascript
{
  type: 'error',
  timestamp: 1699123456789,
  userId: 'user-123',
  sessionId: 'session-abc',
  url: 'https://example.com/page',
  errorType: 'javascript' | 'resource' | 'style',
  message: '错误信息',
  stack: '错误堆栈',
  filename: 'script.js',
  lineno: 42,
  colno: 15
}
```

## 高级特性

### 采样控制
```javascript
const tracker = new AutoTracker({
  appId: 'your-app-id',
  endpoint: 'https://your-api.com/track',
  sampleRate: 0.1 // 只对10%的用户进行追踪
});
```

### 离线支持
SDK自动处理网络断开情况，在网络恢复时重新发送缓存的事件。

### 性能优化
- 事件队列批量发送
- 防抖和节流处理
- 页面卸载时使用sendBeacon确保数据发送
- 自动采样减少服务器压力

## 服务端接口

SDK会向配置的endpoint发送POST请求，数据格式：

```javascript
{
  events: [/* 事件数组 */],
  timestamp: 1699123456789,
  userAgent: 'Mozilla/5.0...',
  url: 'https://example.com/page'
}
```

建议的服务端响应：
- 成功：HTTP 200
- 失败：HTTP 4xx/5xx（SDK会自动重试）

## 浏览器兼容性

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## 开发和构建

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建
npm run build

# 运行测试
npm test
```

## 示例

查看 `example/index.html` 文件获取完整的使用示例。

## 许可证

MIT License