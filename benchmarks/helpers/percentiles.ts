export interface Sample { p50: number; p95: number; p99: number; mean: number }

/** Times each call individually after a warm-up. Values are microseconds. */
export async function sample(operation: (index: number) => unknown, iterations = 20_000): Promise<Sample> {
    for (let index = 0; index < iterations / 4; index++) await operation(index);
    const values = new Float64Array(iterations);
    for (let index = 0; index < iterations; index++) {
        const started = process.hrtime.bigint();
        await operation(index);
        values[index] = Number(process.hrtime.bigint() - started) / 1000;
    }
    values.sort();
    const at = (percent: number) => values[Math.max(0, Math.ceil(iterations * percent / 100) - 1)];
    return { p50: at(50), p95: at(95), p99: at(99), mean: values.reduce((sum, value) => sum + value, 0) / iterations };
}

export function report(name: string, { p50, p95, p99, mean }: Sample): void {
    console.log(`  ${name.padEnd(42)} p50 ${p50.toFixed(2).padStart(9)}  p95 ${p95.toFixed(2).padStart(9)}  p99 ${p99.toFixed(2).padStart(9)}  mean ${mean.toFixed(2).padStart(9)}`);
}
