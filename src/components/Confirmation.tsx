import { createContext, useLayoutEffect, useContext, useRef, useState, type ReactNode } from 'react'
import { TriangleAlert, X } from 'lucide-react'

type Confirm = (title: string, description: string, action: string) => Promise<boolean>
type Request = { title: string; description: string; action: string; resolve: (answer: boolean) => void }
const Context = createContext<Confirm | null>(null)

export function useConfirmation() {
  const ask = useContext(Context)
  if (!ask) throw new Error('Missing confirmation provider')
  return ask
}

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [request, setRequest] = useState<Request | null>(null)
  const ask: Confirm = (title, description, action) =>
    new Promise((resolve) => {
      setRequest({ title, description, action, resolve })
    })
  useLayoutEffect(() => {
    if (request) dialog.current?.showModal()
  }, [request])
  function finish(answer: boolean) {
    dialog.current?.close()
    request?.resolve(answer)
    setRequest(null)
  }
  return (
    <Context.Provider value={ask}>
      {children}
      <dialog
        ref={dialog}
        className="confirm-dialog"
        role="alertdialog"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-description"
        onCancel={(event) => {
          event.preventDefault()
          finish(false)
        }}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          if (event.target === dialog.current) finish(false)
        }}
      >
        <div>
          <header>
            <span>
              <TriangleAlert size={22} />
            </span>
            <button aria-label="Close confirmation" onClick={() => finish(false)}>
              <X size={18} />
            </button>
          </header>
          <h2 id="confirmation-title">{request?.title}</h2>
          <p id="confirmation-description">{request?.description}</p>
          <footer>
            <button onClick={() => finish(false)}>Cancel</button>
            <button className="confirm-action" onClick={() => finish(true)}>
              {request?.action}
            </button>
          </footer>
        </div>
      </dialog>
    </Context.Provider>
  )
}
