import {
    isDeepStrictEqual
} from "node:util";

export class EditorHistory<T> {
    private past: T[] = [];
    private future: T[] = [];
    private current: T;

    public constructor(
        initial: T,
        private readonly capacity = 100
    ) {
        if (
            !Number.isSafeInteger(capacity) ||
            capacity < 1
        ) {
            throw new Error(
                "Invalid history capacity"
            );
        }

        this.current =
            structuredClone(initial);
    }

    public get value(): T {
        return structuredClone(
            this.current
        );
    }

    public get canUndo(): boolean {
        return this.past.length > 0;
    }

    public get canRedo(): boolean {
        return this.future.length > 0;
    }

    public get undoCount(): number {
        return this.past.length;
    }

    public get redoCount(): number {
        return this.future.length;
    }

    public commit(next: T): boolean {
        if (
            isDeepStrictEqual(
                this.current,
                next
            )
        ) {
            return false;
        }

        this.past.push(
            structuredClone(
                this.current
            )
        );

        if (
            this.past.length >
            this.capacity
        ) {
            this.past.shift();
        }

        this.current =
            structuredClone(next);

        this.future = [];

        return true;
    }

    public undo(): boolean {
        if (!this.canUndo) {
            return false;
        }

        this.future.push(
            structuredClone(
                this.current
            )
        );

        this.current =
            this.past.pop()!;

        return true;
    }

    public redo(): boolean {
        if (!this.canRedo) {
            return false;
        }

        this.past.push(
            structuredClone(
                this.current
            )
        );

        this.current =
            this.future.pop()!;

        return true;
    }

    public reset(value: T): void {
        this.current =
            structuredClone(value);

        this.past = [];
        this.future = [];
    }
}