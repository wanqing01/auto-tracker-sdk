import { TrackingEvent } from '../types';

export class EventQueue {
  private queue: TrackingEvent[] = [];
  private maxSize: number;
  private flushInterval: number;
  private endpoint: string;
  private timer?: number;
  private isOnline: boolean = navigator.onLine;

  constructor(endpoint: string, maxSize: number = 100, flushInterval: number = 5000) {
    this.endpoint = endpoint;
    this.maxSize = maxSize;
    this.flushInterval = flushInterval;

    this.setupNetworkListener();
    this.setupPeriodicFlush();
    this.setupPageUnloadFlush();
  }

  // 添加事件到队列
  push(event: TrackingEvent): void {
    this.queue.push(event);

    // 如果队列满了，立即发送
    if (this.queue.length >= this.maxSize) {
      this.flush();
    }
  }

  // 立即发送队列中的所有事件
  async flush(): Promise<void> {
    if (this.queue.length === 0 || !this.isOnline) {
      return;
    }

    const events = [...this.queue];
    this.queue = [];

    try {
      await this.sendEvents(events);
    } catch (error) {
      console.warn('Failed to send events:', error);
      // 发送失败时，将事件重新加入队列（但限制重试次数）
      const retriableEvents = events.filter(event =>
        !(event as any)._retryCount || (event as any)._retryCount < 3
      );

      retriableEvents.forEach(event => {
        (event as any)._retryCount = ((event as any)._retryCount || 0) + 1;
      });

      this.queue.unshift(...retriableEvents);
    }
  }

  // 发送事件到服务器
  private async sendEvents(events: TrackingEvent[]): Promise<void> {
    const payload = {
      events,
      timestamp: Date.now(),
      userAgent: navigator.userAgent,
      url: window.location.href
    };

    // 优先使用 sendBeacon（适用于页面卸载时）
    if (navigator.sendBeacon && events.length < 10) {
      const success = navigator.sendBeacon(
        this.endpoint,
        JSON.stringify(payload)
      );

      if (success) {
        return;
      }
    }

    // 使用 fetch 发送
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      keepalive: true // 确保在页面卸载时也能发送
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
  }

  // 设置网络状态监听
  private setupNetworkListener(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      // 网络恢复时立即发送队列中的事件
      this.flush();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
  }

  // 设置定期发送
  private setupPeriodicFlush(): void {
    this.timer = window.setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  // 设置页面卸载时发送
  private setupPageUnloadFlush(): void {
    const handleUnload = () => {
      this.flush();
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    // 页面可见性变化时也发送（用户切换标签页）
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.flush();
      }
    });
  }

  // 获取队列状态
  getStatus(): { queueSize: number; isOnline: boolean } {
    return {
      queueSize: this.queue.length,
      isOnline: this.isOnline
    };
  }

  // 清空队列
  clear(): void {
    this.queue = [];
  }

  // 销毁队列
  destroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.flush(); // 最后发送一次
  }
}