function App() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-950 text-white">
      <h1 className="text-5xl font-bold tracking-tight">
        Hello <span className="text-blue-400">Tailwind!</span>
      </h1>

      <p className="text-slate-400">
        Welcome to my first Tailwind app.
      </p>

      <button className="rounded-lg bg-blue-600 px-5 py-2 font-medium transition-colors hover:bg-blue-500">
        Get Started
      </button>
    </main>
  );
}

export default App;
