import { PerformanceEvent, ResourceTiming } from '../types';
import { getSessionId, getUserId } from '../utils';

export class PerformanceTracker {
  private sessionId: string;
  private userId: string;
  private isTracking: boolean = false;
  private onEvent: (event: PerformanceEvent) => void;
  private observer?: PerformanceObserver;

  constructor(onEvent: (event: PerformanceEvent) => void) {
    this.onEvent = onEvent;
    this.sessionId = getSessionId();
    this.userId = getUserId();
  }

  // 开始性能监控
  start(): void {
    if (this.isTracking) return;

    this.isTracking = true;
    this.trackWebVitals();
    this.trackResourceTiming();
    this.trackNavigationTiming();
  }

  // 停止性能监控
  stop(): void {
    this.isTracking = false;
    this.observer?.disconnect();
  }

  // 监控Web Vitals核心指标
  private trackWebVitals(): void {
    // 首次内容绘制 (FCP)
    this.observePerformanceEntry('paint', (entries) => {
      const fcpEntry = entries.find(entry => entry.name === 'first-contentful-paint');
      if (fcpEntry) {
        this.sendPerformanceEvent({
          fcp: fcpEntry.startTime
        });
      }
    });

    // 最大内容绘制 (LCP)
    this.observePerformanceEntry('largest-contentful-paint', (entries) => {
      const lcpEntry = entries[entries.length - 1];
      if (lcpEntry) {
        this.sendPerformanceEvent({
          lcp: lcpEntry.startTime
        });
      }
    });

    // 首次输入延迟 (FID)
    this.observePerformanceEntry('first-input', (entries) => {
      const fidEntry = entries[0] as PerformanceEventTiming;
      if (fidEntry) {
        this.sendPerformanceEvent({
          fid: fidEntry.processingStart - fidEntry.startTime
        });
      }
    });

    // 累积布局偏移 (CLS)
    this.observePerformanceEntry('layout-shift', (entries) => {
      let clsValue = 0;
      entries.forEach(entry => {
        if (!(entry as any).hadRecentInput) {
          clsValue += (entry as any).value;
        }
      });

      if (clsValue > 0) {
        this.sendPerformanceEvent({
          cls: clsValue
        });
      }
    });
  }

  // 监控资源加载性能
  private trackResourceTiming(): void {
    this.observePerformanceEntry('resource', (entries) => {
      const resources: ResourceTiming[] = entries.map(entry => ({
        name: entry.name,
        duration: entry.duration,
        size: (entry as any).transferSize || 0,
        type: this.getResourceType(entry.name)
      }));

      this.sendPerformanceEvent({
        resourceTiming: resources
      });
    });
  }

  // 监控导航性能
  private trackNavigationTiming(): void {
    window.addEventListener('load', () => {
      setTimeout(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;

        if (navigation) {
          const metrics = {
            ttfb: navigation.responseStart - navigation.requestStart,
            domReady: navigation.domContentLoadedEventEnd - navigation.startTime,
            loadComplete: navigation.loadEventEnd - navigation.startTime,
            whiteScreen: this.calculateWhiteScreenTime(navigation)
          };

          this.sendPerformanceEvent(metrics);
        }
      }, 0);
    });
  }

  // 计算白屏时间
  private calculateWhiteScreenTime(navigation: PerformanceNavigationTiming): number {
    // 白屏时间 = 首次绘制时间 - 导航开始时间
    const paintEntries = performance.getEntriesByType('paint');
    const firstPaint = paintEntries.find(entry => entry.name === 'first-paint');

    if (firstPaint) {
      return firstPaint.startTime;
    }

    // 如果没有paint API，使用DOM开始解析时间作为近似值
    return navigation.domInteractive - navigation.startTime;
  }

  // 观察性能条目
  private observePerformanceEntry(
    entryType: string,
    callback: (entries: PerformanceEntry[]) => void
  ): void {
    try {
      if ('PerformanceObserver' in window) {
        const observer = new PerformanceObserver((list) => {
          if (this.isTracking) {
            callback(list.getEntries());
          }
        });

        observer.observe({ entryTypes: [entryType] });
        this.observer = observer;
      }
    } catch (error) {
      console.warn(`Failed to observe ${entryType}:`, error);
    }
  }

  // 获取资源类型
  private getResourceType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase();

    if (!extension) return 'other';

    const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
    const scriptTypes = ['js', 'jsx', 'ts', 'tsx'];
    const styleTypes = ['css', 'scss', 'sass', 'less'];
    const fontTypes = ['woff', 'woff2', 'ttf', 'otf', 'eot'];

    if (imageTypes.includes(extension)) return 'image';
    if (scriptTypes.includes(extension)) return 'script';
    if (styleTypes.includes(extension)) return 'stylesheet';
    if (fontTypes.includes(extension)) return 'font';

    return 'other';
  }

  // 发送性能事件
  private sendPerformanceEvent(metrics: Partial<PerformanceEvent['metrics']>): void {
    const event: PerformanceEvent = {
      type: 'performance',
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId,
      url: window.location.href,
      metrics
    };

    this.onEvent(event);
  }

  // 手动收集当前性能指标
  collectCurrentMetrics(): void {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const paintEntries = performance.getEntriesByType('paint');

    if (navigation) {
      const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint');

      const metrics = {
        fcp: fcp?.startTime,
        ttfb: navigation.responseStart - navigation.requestStart,
        domReady: navigation.domContentLoadedEventEnd - navigation.startTime,
        loadComplete: navigation.loadEventEnd - navigation.startTime,
        whiteScreen: this.calculateWhiteScreenTime(navigation)
      };

      this.sendPerformanceEvent(metrics);
    }
  }
}