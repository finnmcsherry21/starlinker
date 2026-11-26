import { Slot } from '@radix-ui/react-slot'
import * as Dialog from '@radix-ui/react-dialog'
import * as Label from '@radix-ui/react-label'
import * as Separator from '@radix-ui/react-separator'
import * as Tabs from '@radix-ui/react-tabs'
import * as Tooltip from '@radix-ui/react-tooltip'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { InfoTip, type InfoTipContent } from '@/components/InfoTip'
import { cn } from '@/lib/cn'

export const controlClass =
  'h-9 w-full rounded-md border border-line bg-panel px-2.5 text-sm text-ink shadow-none outline-none transition-colors placeholder:text-muted/70 focus-visible:border-accent-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 disabled:cursor-not-allowed disabled:opacity-50'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-ink hover:bg-accent/90',
        secondary: 'border border-line bg-panel text-ink hover:bg-panel-2',
        ghost: 'text-ink hover:bg-panel-2',
        danger: 'bg-fail text-white hover:bg-fail/90',
      },
      size: {
        default: 'h-9 px-3',
        sm: 'h-8 px-2.5 text-xs',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} type={asChild ? undefined : type} {...props} />
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <InputBox className={className} {...props} />
}

function InputBox({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlClass, className)} {...props} />
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(controlClass, 'h-auto min-h-24 py-2 font-mono text-[13px] leading-relaxed', className)}
      {...props}
    />
  )
}

export function FieldLabel({ children, htmlFor, hint, info }: { children: ReactNode; htmlFor?: string; hint?: string; info?: ReactNode }) {
  return (
    <div className="mb-1 flex items-baseline justify-between gap-2">
      <Label.Root htmlFor={htmlFor} className="inline-flex items-center gap-1 text-sm font-medium text-ink">
        {children}
        {info}
      </Label.Root>
      {hint ? <span className="font-mono text-[11px] text-muted">{hint}</span> : null}
    </div>
  )
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[min(90dvh,720px)] w-[min(100%-1.5rem,32rem)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-lg border border-line bg-panel p-5 text-ink shadow-[var(--shadow)]">
          <Dialog.Title className="pr-8 text-lg font-semibold">{title}</Dialog.Title>
          {description ? <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description> : null}
          <div className="mt-4">{children}</div>
          <Dialog.Close className="absolute top-3 right-3 rounded-md p-1 text-muted hover:bg-panel-2 hover:text-ink" aria-label="Close">
            <X size={16} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Segmented({
  value,
  onChange,
  options,
  label,
  info,
}: {
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  label: string
  info: InfoTipContent
}) {
  return (
    <div className="flex items-center gap-2">
    <InfoTip {...info} />
    <Tabs.Root value={value} onValueChange={onChange}>
      <Tabs.List aria-label={label} className="flex flex-wrap gap-1 rounded-md bg-panel-2 p-1">
        {options.map((option) => (
          <Tabs.Trigger
            key={option.value}
            value={option.value}
            className="rounded px-2.5 py-1.5 text-sm text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 data-[state=active]:bg-panel data-[state=active]:text-ink data-[state=active]:shadow-sm"
          >
            {option.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs.Root>
    </div>
  )
}

export function Hint({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="z-50 max-w-xs rounded-md bg-ink px-2.5 py-1.5 text-xs leading-snug text-bg shadow-lg" sideOffset={6}>
          {text}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function Rule({ className }: { className?: string }) {
  return <Separator.Root className={cn('h-px bg-line', className)} />
}

export function SelectBox({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(controlClass, 'appearance-none bg-[length:12px] pr-8', className)} {...props} />
}
