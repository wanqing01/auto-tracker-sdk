import { DataEvent } from '../types';
import { getSessionId, getUserId, getElementPath, throttle, debounce } from '../utils';

export class DataTracker {
    private sessionId: string;
    private userId: string;
    private pageEnterTime: number;
    private isTracking: boolean = false;
    private onEvent: (event: DataEvent) => void;

    constructor(onEvent: (event: DataEvent) => void) {
        this.onEvent = onEvent;
        this.sessionId = getSessionId();
        this.userId = getUserId();
        this.pageEnterTime = Date.now();
    }

    // 开始数据追踪
    start(): void {
        if (this.isTracking) return;

        this.isTracking = true;
        this.trackPageView();
        this.trackClicks();
        this.trackPageStay();
        this.trackEntrance();
    }

    // 停止数据追踪
    stop(): void {
        this.isTracking = false;
        this.trackPageLeave();
    }

    // 页面浏览量追踪 (PV)
    private trackPageView(): void {
        const event: DataEvent = {
            type: 'pv',
            timestamp: Date.now(),
            userId: this.userId,
            sessionId: this.sessionId,
            url: window.location.href,
            referrer: document.referrer,
            userAgent: navigator.userAgent,
            data: {
                title: document.title,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight
                }
            }
        };

        this.onEvent(event);
    }

    // 点击事件追踪
    private trackClicks(): void {
        const handleClick = throttle((e: MouseEvent) => {
            if (!this.isTracking) return;

            const target = e.target as Element;
            const event: DataEvent = {
                type: 'click',
                timestamp: Date.now(),
                userId: this.userId,
                sessionId: this.sessionId,
                url: window.location.href,
                referrer: document.referrer,
                userAgent: navigator.userAgent,
                data: {
                    element: getElementPath(target),
                    tagName: target.tagName,
                    text: target.textContent?.trim().substring(0, 100),
                    position: {
                        x: e.clientX,
                        y: e.clientY
                    }
                }
            };

            this.onEvent(event);
        }, 100);

        document.addEventListener('click', handleClick, true);
    }

    // 页面停留时间追踪
    private trackPageStay(): void {
        const sendStayTime = debounce(() => {
            if (!this.isTracking) return;

            const stayTime = Date.now() - this.pageEnterTime;
            const event: DataEvent = {
                type: 'stay',
                timestamp: Date.now(),
                userId: this.userId,
                sessionId: this.sessionId,
                url: window.location.href,
                referrer: document.referrer,
                userAgent: navigator.userAgent,
                data: {
                    stayTime,
                    isVisible: !document.hidden
                }
            };

            this.onEvent(event);
        }, 1000);

        // 页面可见性变化时发送停留时间
        document.addEventListener('visibilitychange', sendStayTime);

        // 页面卸载时发送停留时间
        window.addEventListener('beforeunload', () => {
            this.trackPageLeave();
        });
    }

    // 入口来源追踪
    private trackEntrance(): void {
        const entrance = this.getEntranceSource();

        const event: DataEvent = {
            type: 'entrance',
            timestamp: Date.now(),
            userId: this.userId,
            sessionId: this.sessionId,
            url: window.location.href,
            referrer: document.referrer,
            userAgent: navigator.userAgent,
            data: {
                source: entrance.source,
                medium: entrance.medium,
                campaign: entrance.campaign,
                keyword: entrance.keyword
            }
        };

        this.onEvent(event);
    }

    // 页面离开追踪
    private trackPageLeave(): void {
        const stayTime = Date.now() - this.pageEnterTime;

        const event: DataEvent = {
            type: 'stay',
            timestamp: Date.now(),
            userId: this.userId,
            sessionId: this.sessionId,
            url: window.location.href,
            referrer: document.referrer,
            userAgent: navigator.userAgent,
            data: {
                stayTime,
                isLeaving: true
            }
        };

        // 使用 sendBeacon 确保数据发送
        if ('sendBeacon' in navigator) {
            this.sendEventWithBeacon(event);
        }
    }

    // 获取入口来源信息
    private getEntranceSource() {
        const url = new URL(window.location.href);
        const referrer = document.referrer;

        // 从URL参数获取UTM信息
        const utmSource = url.searchParams.get('utm_source');
        const utmMedium = url.searchParams.get('utm_medium');
        const utmCampaign = url.searchParams.get('utm_campaign');
        const utmKeyword = url.searchParams.get('utm_term');

        if (utmSource) {
            return {
                source: utmSource,
                medium: utmMedium || 'unknown',
                campaign: utmCampaign || 'unknown',
                keyword: utmKeyword || 'unknown'
            };
        }

        // 根据referrer判断来源
        if (!referrer) {
            return {
                source: 'direct',
                medium: 'none',
                campaign: 'direct',
                keyword: 'none'
            };
        }

        const referrerDomain = new URL(referrer).hostname;
        const currentDomain = window.location.hostname;

        if (referrerDomain === currentDomain) {
            return {
                source: 'internal',
                medium: 'referral',
                campaign: 'internal',
                keyword: 'none'
            };
        }

        // 检查是否来自搜索引擎
        const searchEngines = ['google', 'baidu', 'bing', 'yahoo', 'sogou'];
        const isSearchEngine = searchEngines.some(engine =>
            referrerDomain.includes(engine)
        );

        if (isSearchEngine) {
            return {
                source: referrerDomain,
                medium: 'organic',
                campaign: 'organic',
                keyword: 'unknown'
            };
        }

        return {
            source: referrerDomain,
            medium: 'referral',
            campaign: 'referral',
            keyword: 'none'
        };
    }

    // 使用sendBeacon发送事件
    private sendEventWithBeacon(event: DataEvent): void {
        try {
            const data = JSON.stringify(event);
            navigator.sendBeacon('/api/track', data);
        } catch (error) {
            console.warn('Failed to send beacon:', error);
        }
    }
}