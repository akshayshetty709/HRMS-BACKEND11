export class Timer {
    private startTime: number;

    start() {
        this.startTime = Date.now();
    }

    end(label: string) {
       const ms = Date.now() - this.startTime;
       console.log(`⏱ ${label}: ${ms}ms`);
       return ms;
    }
}