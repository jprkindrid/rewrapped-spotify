import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { Card, Segmented } from "@/components/ui";
import { scopeLabel, useScope } from "@/state/scope";
import { useDebounced } from "@/lib/useDebounced";
import { RankedList } from "./RankedList";
import { SearchResults } from "./SearchResults";

export function TopPage() {
    const { tab = "artists" } = useSearch({ from: "/you/top" });
    const navigate = useNavigate();
    const { scope } = useScope();
    const [query, setQuery] = useState("");
    const q = useDebounced(query.trim());
    const searching = q.length >= 2;

    return (
        <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                    <p className="text-ink-3 text-sm">{scopeLabel(scope)}</p>
                    <h1 className="display mt-2 text-5xl">Your top {tab}</h1>
                </div>
                <Segmented
                    className="justify-self-center sm:justify-self-auto"
                    label="Show"
                    value={tab}
                    onChange={(t) =>
                        navigate({
                            to: "/you/top",
                            resetScroll: false,
                            search: (prev) => ({
                                ...prev,
                                tab: t === "artists" ? undefined : t,
                            }),
                        })
                    }
                    options={[
                        { value: "artists", label: "Artists" },
                        { value: "tracks", label: "Tracks" },
                    ]}
                />
            </div>

            <div className="relative">
                <Search
                    className="text-ink-3 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
                    aria-hidden
                />
                <input
                    type="search"
                    enterKeyHint="search"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Find any ${tab === "artists" ? "artist" : "track"} and see where it ranks`}
                    aria-label={`Search ${tab}`}
                    className="bg-surface text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-12 w-full rounded-lg pr-12 pl-11 ring-1 outline-none focus:ring-2 [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => setQuery("")}
                        className="text-ink-3 hover:bg-raised hover:text-ink absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-md sm:right-3 sm:size-7"
                        aria-label="Clear search"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                )}
            </div>

            <Card className="p-2 sm:p-3">
                {searching ? (
                    <SearchResults key={tab} query={q} entity={tab} />
                ) : (
                    <RankedList key={tab} entity={tab} />
                )}
            </Card>
        </div>
    );
}
