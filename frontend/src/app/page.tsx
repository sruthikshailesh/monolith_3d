import project from "@/lib/project";

async function getCurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export default async function Home() {
  const year = await getCurrentYear();

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-50 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <a href="#top" className="text-sm font-semibold tracking-widest uppercase">
            {project.name}
          </a>
          <nav aria-label="Main">
            <ul className="flex items-center gap-4 text-sm text-neutral-300 sm:gap-6">
              {project.navigation.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="transition-colors hover:text-neutral-100">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main id="top" className="flex-1">
        <section className="mx-auto w-full max-w-5xl px-6 py-24 sm:py-32">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            {project.name}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-neutral-300 sm:text-xl">
            {project.tagline}
          </p>
          <p className="mt-3 text-sm text-neutral-400">{project.location}</p>
          <a
            href="#contact"
            className="mt-10 inline-flex items-center rounded-full bg-neutral-100 px-6 py-3 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-300"
          >
            Book a viewing
          </a>
        </section>

        <section id="about" className="scroll-mt-16 border-t border-neutral-800">
          <div className="mx-auto w-full max-w-5xl px-6 py-20">
            <h2 className="text-sm font-semibold tracking-widest text-neutral-400 uppercase">
              About
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-neutral-300">
              Monolith is a residential building with five levels and a limited
              number of apartments. Explore the floors below.
            </p>
          </div>
        </section>

        <section id="floors" className="scroll-mt-16 border-t border-neutral-800">
          <div className="mx-auto w-full max-w-5xl px-6 py-20">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Floors
            </h2>
            <ul className="mt-8 divide-y divide-neutral-800 border-y border-neutral-800">
              {project.floors.map((floor) => {
                const available = floor.apartments.filter(
                  (apartment) => apartment.available
                ).length;

                return (
                  <li
                    key={floor.level}
                    className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between"
                  >
                    <span className="text-base font-medium">{floor.label}</span>
                    <span className="text-sm text-neutral-400">
                      {`${available} of ${floor.apartments.length} available`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="contact" className="scroll-mt-16 border-t border-neutral-800">
          <div className="mx-auto w-full max-w-5xl px-6 py-20">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Book a viewing
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-neutral-300">
              The booking form arrives in a later phase.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-800">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-8 text-sm text-neutral-400 sm:flex-row sm:items-center sm:justify-between">
          <span>{project.name}</span>
          <span>{year}</span>
        </div>
      </footer>
    </div>
  );
}
