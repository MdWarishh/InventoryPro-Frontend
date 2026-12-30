import { Lock } from 'lucide-react'

/** Shown when a user opens a page their permissions do not allow. */
export function NoAccess({ page }: { page: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5 text-zinc-500" />
        </div>
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">No access to {page}</h2>
        <p className="text-sm text-zinc-500 mt-1">You do not have permission to view this page. Please ask your admin to give you access from Users → Permissions.</p>
      </div>
    </div>
  )
}
