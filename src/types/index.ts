// 配置接口
export interface TrackerConfig {
  appId: string;
  endpoint: string;
  userId?: string;
  enableDataTracking?: boolean;
  enablePerformanceTracking?: boolean;
  enableErrorTracking?: boolean;
  sampleRate?: number;
  maxEvents?: number;
  flushInterval?: number;
}

// 数据监控事件类型
export interface DataEvent {
  type: 'pv' | 'click' | 'stay' | 'entrance';
  timestamp: number;
  userId?: string;
  sessionId: string;
  url: string;
  referrer: string;
  userAgent: string;
  data?: Record<string, any>;
}

// 性能监控数据
export interface PerformanceEvent {
  type: 'performance';
  timestamp: number;
  userId?: string;
  sessionId: string;
  url: string;
  metrics: {
    fcp?: number; // 首屏加载时间
    lcp?: number; // 最大内容绘制
    fid?: number; // 首次输入延迟
    cls?: number; // 累积布局偏移
    ttfb?: number; // 首字节时间
    domReady?: number; // DOM就绪时间
    loadComplete?: number; // 页面完全加载时间
    whiteScreen?: number; // 白屏时间
    resourceTiming?: ResourceTiming[];
  };
}

export interface ResourceTiming {
  name: string;
  duration: number;
  size: number;
  type: string;
}

// 异常监控数据
export interface ErrorEvent {
  type: 'error';
  timestamp: number;
  userId?: string;
  sessionId: string;
  url: string;
  errorType: 'javascript' | 'resource' | 'style';
  message: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  source?: string;
}

export type TrackingEvent = DataEvent | PerformanceEvent | ErrorEvent;