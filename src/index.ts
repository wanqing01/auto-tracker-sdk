import { TrackerConfig, TrackingEvent } from './types';
import { DataTracker } from './core/DataTracker';
import { PerformanceTracker } from './core/PerformanceTracker';
import { ErrorTracker } from './core/ErrorTracker';
import { EventQueue } from './core/EventQueue';

export class AutoTracker {
  private config: TrackerConfig;
  private dataTracker?: DataTracker;
  private performanceTracker?: PerformanceTracker;
  private errorTracker?: ErrorTracker;
  private eventQueue: EventQueue;
  private isInitialized: boolean = false;

  constructor(config: TrackerConfig) {
    this.config = {
      enableDataTracking: true,
      enablePerformanceTracking: true,
      enableErrorTracking: true,
      sampleRate: 1.0,
      maxEvents: 100,
      flushInterval: 5000,
      ...config
    };

    this.eventQueue = new EventQueue(
      this.config.endpoint,
      this.config.maxEvents,
      this.config.flushInterval
    );
  }

  // 初始化SDK
  init(): void {
    if (this.isInitialized) {
      console.warn('AutoTracker already initialized');
      return;
    }

    // 采样率控制
    if (Math.random() > this.config.sampleRate!) {
      console.log('AutoTracker: Skipped due to sample rate');
      return;
    }

    this.isInitialized = true;

    // 初始化各个追踪器
    if (this.config.enableDataTracking) {
      this.dataTracker = new DataTracker(this.handleEvent.bind(this));
      this.dataTracker.start();
    }

    if (this.config.enablePerformanceTracking) {
      this.performanceTracker = new PerformanceTracker(this.handleEvent.bind(this));
      this.performanceTracker.start();
    }

    if (this.config.enableErrorTracking) {
      this.errorTracker = new ErrorTracker(this.handleEvent.bind(this));
      this.errorTracker.start();
    }

    console.log('AutoTracker initialized successfully');
  }

  // 处理事件
  private handleEvent(event: TrackingEvent): void {
    // 添加公共字段
    if (this.config.userId) {
      event.userId = this.config.userId;
    }

    // 添加应用ID
    (event as any).appId = this.config.appId;

    // 发送到队列
    this.eventQueue.push(event);
  }

  // 手动发送自定义事件
  track(eventName: string, properties?: Record<string, any>): void {
    if (!this.isInitialized) {
      console.warn('AutoTracker not initialized');
      return;
    }

    const event: TrackingEvent = {
      type: 'click', // 使用click类型作为自定义事件
      timestamp: Date.now(),
      userId: this.config.userId,
      sessionId: '', // 会在DataTracker中设置
      url: window.location.href,
      referrer: document.referrer,
      userAgent: navigator.userAgent,
      data: {
        customEvent: eventName,
        properties
      }
    } as any;

    this.handleEvent(event);
  }

  // 设置用户ID
  setUserId(userId: string): void {
    this.config.userId = userId;
    localStorage.setItem('_tracker_user_id', userId);
  }

  // 手动收集性能指标
  collectPerformance(): void {
    if (this.performanceTracker) {
      this.performanceTracker.collectCurrentMetrics();
    }
  }

  // 手动报告错误
  reportError(error: Error, context?: Record<string, any>): void {
    if (this.errorTracker) {
      this.errorTracker.reportError(error, context);
    }
  }

  // 立即发送所有待发送的事件
  flush(): Promise<void> {
    return this.eventQueue.flush();
  }

  // 获取SDK状态
  getStatus(): {
    isInitialized: boolean;
    config: TrackerConfig;
    queueStatus: { queueSize: number; isOnline: boolean };
  } {
    return {
      isInitialized: this.isInitialized,
      config: this.config,
      queueStatus: this.eventQueue.getStatus()
    };
  }

  // 销毁SDK
  destroy(): void {
    if (this.dataTracker) {
      this.dataTracker.stop();
    }
    
    if (this.performanceTracker) {
      this.performanceTracker.stop();
    }
    
    if (this.errorTracker) {
      this.errorTracker.stop();
    }

    this.eventQueue.destroy();
    this.isInitialized = false;
  }
}

// 导出类型
export * from './types';

// 默认导出
export default AutoTracker;

// 全局安装方法
export function install(config: TrackerConfig): AutoTracker {
  const tracker = new AutoTracker(config);
  
  // 挂载到全局对象
  (window as any).__autoTracker = tracker;
  
  // 自动初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      tracker.init();
    });
  } else {
    tracker.init();
  }
  
  return tracker;
}