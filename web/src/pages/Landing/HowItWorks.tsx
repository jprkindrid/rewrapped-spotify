export function HowItWorks() {
    const steps = [
        {
            title: "Ask Spotify for your history",
            body: (
                <>
                    On Spotify’s{" "}
                    <a
                        href="https://www.spotify.com/account/privacy/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-ink font-medium underline underline-offset-2"
                    >
                        privacy page
                    </a>
                    , request{" "}
                    <strong className="text-ink font-semibold">
                        Extended streaming history
                    </strong>
                    . It arrives by email, usually within a few days.
                </>
            ),
        },
        {
            title: "Drop in the zip",
            body: "Upload the whole download, or just the Streaming_History_Audio JSON files inside.",
        },
        {
            title: "Explore every play",
            body: "Pick a year or any date range, and rank by plays or by time listened.",
        },
    ];
    return (
        <section aria-labelledby="how" className="border-line border-t py-16">
            <h2 id="how" className="text-2xl font-semibold tracking-tight">
                How it works
            </h2>
            <ol className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
                {steps.map((s, i) => (
                    <li key={s.title}>
                        <span className="tnum text-accent-ink text-sm font-semibold">
                            Step {i + 1}
                        </span>
                        <h3 className="mt-2 text-lg font-semibold tracking-tight">
                            {s.title}
                        </h3>
                        <p className="text-ink-2 mt-2 text-sm leading-relaxed">
                            {s.body}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}
