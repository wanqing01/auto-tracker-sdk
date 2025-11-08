import { ErrorEvent } from '../types';
import { getSessionId, getUserId } from '../utils';

export class ErrorTracker {
  private sessionId: string;
  private userId: string;
  private isTracking: boolean = false;
  private onEvent: (event: ErrorEvent) => void;
  private originalConsoleError: typeof console.error;

  constructor(onEvent: (event: ErrorEvent) => void) {
    this.onEvent = onEvent;
    this.sessionId = getSessionId();
    this.userId = getUserId();
    this.originalConsoleError = console.error;
  }

  // 开始异常监控
  start(): void {
    if (this.isTracking) return;
    
    this.isTracking = true;
    this.trackJavaScriptErrors();
    this.trackResourceErrors();
    this.trackPromiseRejections();
    this.trackStyleErrors();
    this.interceptConsoleError();
  }

  // 停止异常监控
  stop(): void {
    this.isTracking = false;
    this.restoreConsoleError();
  }

  // JavaScript运行时错误监控
  private trackJavaScriptErrors(): void {
    window.addEventListener('error', (event) => {
      if (!this.isTracking) return;

      const errorEvent: ErrorEvent = {
        type: 'error',
        timestamp: Date.now(),
        userId: this.userId,
        sessionId: this.sessionId,
        url: window.location.href,
        errorType: 'javascript',
        message: event.message,
        stack: event.error?.stack,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        source: this.getErrorSource(event.error)
      };

      this.onEvent(errorEvent);
    });
  }

  // 资源加载错误监控
  private trackResourceErrors(): void {
    window.addEventListener('error', (event) => {
      if (!this.isTracking) return;
      
      const target = event.target;
      
      // 检查是否是资源加载错误
      if (target && target !== window && target instanceof HTMLElement && 
          (target.tagName === 'IMG' || target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
        
        const errorEvent: ErrorEvent = {
          type: 'error',
          timestamp: Date.now(),
          userId: this.userId,
          sessionId: this.sessionId,
          url: window.location.href,
          errorType: 'resource',
          message: `Failed to load ${target.tagName.toLowerCase()}: ${(target as any).src || (target as any).href}`,
          source: (target as any).src || (target as any).href
        };

        this.onEvent(errorEvent);
      }
    }, true);
  }

  // Promise未捕获异常监控
  private trackPromiseRejections(): void {
    window.addEventListener('unhandledrejection', (event) => {
      if (!this.isTracking) return;

      const errorEvent: ErrorEvent = {
        type: 'error',
        timestamp: Date.now(),
        userId: this.userId,
        sessionId: this.sessionId,
        url: window.location.href,
        errorType: 'javascript',
        message: `Unhandled Promise Rejection: ${event.reason}`,
        stack: event.reason?.stack,
        source: 'promise'
      };

      this.onEvent(errorEvent);
    });
  }

  // 样式丢失异常监控
  private trackStyleErrors(): void {
    // 监控CSS加载失败
    window.addEventListener('error', (event) => {
      if (!this.isTracking) return;
      
      const target = event.target as HTMLLinkElement;
      
      if (target && target.tagName === 'LINK' && target.rel === 'stylesheet') {
        const errorEvent: ErrorEvent = {
          type: 'error',
          timestamp: Date.now(),
          userId: this.userId,
          sessionId: this.sessionId,
          url: window.location.href,
          errorType: 'style',
          message: `Failed to load stylesheet: ${target.href}`,
          source: target.href
        };

        this.onEvent(errorEvent);
      }
    }, true);

    // 检查关键样式是否加载成功
    this.checkCriticalStyles();
  }

  // 检查关键样式
  private checkCriticalStyles(): void {
    setTimeout(() => {
      if (!this.isTracking) return;

      // 检查是否有样式表加载
      const stylesheets = document.styleSheets;
      const loadedStyles = Array.from(stylesheets).length;

      if (loadedStyles === 0) {
        const errorEvent: ErrorEvent = {
          type: 'error',
          timestamp: Date.now(),
          userId: this.userId,
          sessionId: this.sessionId,
          url: window.location.href,
          errorType: 'style',
          message: 'No stylesheets loaded - potential style loading failure',
          source: 'style-check'
        };

        this.onEvent(errorEvent);
      }

      // 检查页面是否完全无样式（白屏检测的一种方式）
      this.detectUnstyled();
    }, 3000); // 3秒后检查
  }

  // 检测页面是否无样式
  private detectUnstyled(): void {
    const body = document.body;
    const computedStyle = window.getComputedStyle(body);
    
    // 检查body是否有基本样式
    const hasBasicStyles = 
      computedStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      computedStyle.color !== 'rgb(0, 0, 0)' ||
      computedStyle.fontFamily !== 'Times' || // 默认字体
      computedStyle.fontSize !== '16px';

    if (!hasBasicStyles) {
      // 进一步检查页面元素
      const elements = document.querySelectorAll('*');
      let styledElements = 0;

      for (let i = 0; i < Math.min(elements.length, 50); i++) {
        const style = window.getComputedStyle(elements[i]);
        if (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || 
            style.color !== 'rgb(0, 0, 0)') {
          styledElements++;
        }
      }

      if (styledElements < 3) {
        const errorEvent: ErrorEvent = {
          type: 'error',
          timestamp: Date.now(),
          userId: this.userId,
          sessionId: this.sessionId,
          url: window.location.href,
          errorType: 'style',
          message: 'Page appears to be unstyled - potential CSS loading failure',
          source: 'unstyled-detection'
        };

        this.onEvent(errorEvent);
      }
    }
  }

  // 拦截console.error
  private interceptConsoleError(): void {
    console.error = (...args: any[]) => {
      if (this.isTracking) {
        const message = args.map(arg => 
          typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
        ).join(' ');

        const errorEvent: ErrorEvent = {
          type: 'error',
          timestamp: Date.now(),
          userId: this.userId,
          sessionId: this.sessionId,
          url: window.location.href,
          errorType: 'javascript',
          message: `Console Error: ${message}`,
          source: 'console'
        };

        this.onEvent(errorEvent);
      }

      // 调用原始的console.error
      this.originalConsoleError.apply(console, args);
    };
  }

  // 恢复原始console.error
  private restoreConsoleError(): void {
    console.error = this.originalConsoleError;
  }

  // 获取错误来源信息
  private getErrorSource(error: Error): string {
    if (!error || !error.stack) return 'unknown';

    const stackLines = error.stack.split('\n');
    const relevantLine = stackLines.find(line => 
      line.includes('.js') || line.includes('.ts') || line.includes('.jsx') || line.includes('.tsx')
    );

    return relevantLine ? relevantLine.trim() : 'unknown';
  }

  // 手动报告错误
  reportError(error: Error, context?: Record<string, any>): void {
    const errorEvent: ErrorEvent = {
      type: 'error',
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId,
      url: window.location.href,
      errorType: 'javascript',
      message: error.message,
      stack: error.stack,
      source: 'manual-report'
    };

    if (context) {
      (errorEvent as any).context = context;
    }

    this.onEvent(errorEvent);
  }
}