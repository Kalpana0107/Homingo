import { FileCheck2 } from 'lucide-react'

function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <FileCheck2 className="h-6 w-6 text-indigo-600" />
          <h1 className="text-xl font-semibold">
            AI Accounting &amp; GST Monthly Close Firm
          </h1>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          BharatCraft Components Pvt Ltd · GSTIN 27AABCB1234F1Z5 · Period 2026-11
        </p>
      </div>
    </main>
  )
}

export default App
