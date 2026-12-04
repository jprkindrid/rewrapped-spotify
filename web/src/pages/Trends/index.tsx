import { useDataSpan } from "@/api/queries";
import { scopeDays, useScope } from "@/state/scope";
import { RankChanges } from "./RankChanges";
import { TimeListened } from "./TimeListened";
import { Variety } from "./Variety";

function useDefaultInterval(): "monthly" | "yearly" {
    const { scope } = useScope();
    const span = useDataSpan();
    return scopeDays(scope, span.data?.first) <= 2 * 366 ? "monthly" : "yearly";
}

export function TrendsPage() {
    const initial = useDefaultInterval();
    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Trends</h1>
            <RankChanges initial={initial} />
            <TimeListened initial={initial} />
            <Variety initial={initial} />
        </div>
    );
}
