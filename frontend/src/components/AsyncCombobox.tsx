import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/utils'
import type { Page } from '@/types/api'

export interface AsyncComboboxProps<T> {
  id?: string
  ariaLabel?: string
  value: string
  selectedLabel?: string
  onChange: (value: string, item?: T) => void
  fetcher: (query: string, page: number) => Promise<Page<T>>
  getOptionValue: (item: T) => string
  getOptionLabel: (item: T) => string
  getOptionDescription?: (item: T) => string
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  errorMessage?: string
  allowClear?: boolean
  clearValue?: string
  clearLabel?: string
  disabled?: boolean
  className?: string
  preloadOnMount?: boolean
}

export function AsyncCombobox<T>({
  id,
  ariaLabel,
  value,
  selectedLabel,
  onChange,
  fetcher,
  getOptionValue,
  getOptionLabel,
  getOptionDescription,
  placeholder = 'Selecione...',
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'Nenhum resultado encontrado.',
  errorMessage = 'Erro ao carregar opções.',
  allowClear = false,
  clearValue = '',
  clearLabel = 'Todos',
  disabled = false,
  className,
  preloadOnMount = false,
}: AsyncComboboxProps<T>) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)

  const [items, setItems] = useState<T[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [internalSelectedLabel, setInternalSelectedLabel] = useState<string>('')

  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const requestSeqRef = useRef(0)

  const loadPage = useCallback(async (query: string, targetPage: number, append: boolean) => {
    const seq = ++requestSeqRef.current
    if (append) {
      setLoadingMore(true)
    } else {
      setLoading(true)
      setError(false)
    }
    try {
      const result = await fetcherRef.current(query, targetPage)
      if (seq !== requestSeqRef.current) return
      setItems(prev => (append ? [...prev, ...result.content] : result.content))
      setPage(result.number)
      setTotalPages(result.totalPages)
    } catch {
      if (seq !== requestSeqRef.current) return
      if (!append) {
        setItems([])
        setError(true)
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
        setLoadingMore(false)
      }
    }
  }, [])

  useEffect(() => {
    if (open) {
      void loadPage(debouncedSearch, 0, false)
    }
  }, [open, debouncedSearch, loadPage])

  useEffect(() => {
    if (preloadOnMount && !disabled) {
      void loadPage('', 0, false)
    }
  }, [preloadOnMount, disabled, loadPage])

  useEffect(() => {
    if (!value || value === clearValue) {
      setInternalSelectedLabel('')
      return
    }
    const found = items.find(item => getOptionValue(item) === value)
    if (found) {
      setInternalSelectedLabel(getOptionLabel(found))
    }
  }, [value, clearValue, items, getOptionValue, getOptionLabel])

  const displayLabel = (() => {
    if (!value || value === clearValue) {
      return allowClear && value === clearValue && clearValue !== '' ? clearLabel : ''
    }
    return selectedLabel || internalSelectedLabel || ''
  })()

  const hasMore = page + 1 < totalPages

  return (
    <Popover open={open} onOpenChange={nextOpen => { if (!disabled) setOpen(nextOpen) }}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn(
            'w-full justify-between font-normal h-9 px-3',
            !displayLabel && 'text-muted-foreground',
            className,
          )}
        >
          <span className="truncate">{displayLabel || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando...
              </div>
            ) : error ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-sm text-destructive">{errorMessage}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadPage(debouncedSearch, 0, false)}
                >
                  Tentar novamente
                </Button>
              </div>
            ) : (
              <>
                <CommandGroup>
                  {allowClear && (
                    <CommandItem
                      value={`__clear__:${clearLabel}`}
                      onSelect={() => {
                        setInternalSelectedLabel('')
                        onChange(clearValue, undefined)
                        setOpen(false)
                      }}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4 shrink-0',
                          value === clearValue ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      <span>{clearLabel}</span>
                    </CommandItem>
                  )}
                  {items.map(item => {
                    const itemVal = getOptionValue(item)
                    const label = getOptionLabel(item)
                    const description = getOptionDescription?.(item)
                    const isSelected = value === itemVal
                    return (
                      <CommandItem
                        key={itemVal}
                        value={`${itemVal}:${label}`}
                        onSelect={() => {
                          setInternalSelectedLabel(label)
                          onChange(itemVal, item)
                          setOpen(false)
                        }}
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4 shrink-0',
                            isSelected ? 'opacity-100' : 'opacity-0',
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{label}</div>
                          {description && (
                            <div className="truncate text-xs text-muted-foreground">{description}</div>
                          )}
                        </div>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>

                {!loading && items.length === 0 && (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    {emptyMessage}
                  </div>
                )}

                {hasMore && (
                  <div className="border-t p-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      disabled={loadingMore}
                      onClick={() => void loadPage(debouncedSearch, page + 1, true)}
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                          Carregando mais...
                        </>
                      ) : (
                        'Carregar mais'
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
