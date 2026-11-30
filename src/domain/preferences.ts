import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'

type StoredState<T> = { key: string; value: T; error: string; pending: boolean }

export function useStored<T>(key: string, initial: T, validate?: (value: unknown) => boolean) {
  const initialRef = useRef(initial)
  const validateRef = useRef(validate)
  validateRef.current = validate

  const read = useCallback((storageKey: string): StoredState<T> => {
    try {
      if (!storageKey.startsWith('qw-md3-')) throw new Error('设置键必须以 qw-md3- 开头')
      const raw = window.localStorage.getItem(storageKey)
      if (raw === null) return { key: storageKey, value: initialRef.current, error: '', pending: false }
      const parsed: unknown = JSON.parse(raw)
      if (validateRef.current && !validateRef.current(parsed)) throw new Error('已保存设置的格式不正确')
      return { key: storageKey, value: parsed as T, error: '', pending: false }
    } catch (cause) {
      return { key: storageKey, value: initialRef.current, error: `无法读取本机设置，已使用默认值：${cause instanceof Error ? cause.message : '存储不可用'}`, pending: false }
    }
  }, [])

  const [state, setState] = useState(() => read(key))

  useEffect(() => {
    setState(current => current.key === key ? current : read(key))
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== key) return
      try {
        if (event.storageArea === window.localStorage) setState(read(key))
      } catch {
        setState(current => ({ ...current, error: '本机存储不可用，设置仅在当前页面保留。' }))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, read])

  useEffect(() => {
    if (!state.pending || state.key !== key) return
    let error = ''
    try {
      if (!key.startsWith('qw-md3-')) throw new Error('设置键必须以 qw-md3- 开头')
      const encoded = JSON.stringify(state.value)
      if (encoded === undefined) throw new Error('设置不能序列化')
      window.localStorage.setItem(key, encoded)
    } catch (cause) {
      error = `无法保存本机设置，修改仅在当前页面保留：${cause instanceof Error ? cause.message : '存储不可用'}`
    }
    setState(current => current === state ? { ...current, error, pending: false } : current)
  }, [key, state])

  const setValue = useCallback((update: SetStateAction<T>) => {
    setState(current => {
      const base = current.key === key ? current : read(key)
      try {
        const next = typeof update === 'function' ? (update as (previous: T) => T)(base.value) : update
        if (validateRef.current && !validateRef.current(next)) throw new Error('设置值的格式不正确')
        const encoded = JSON.stringify(next)
        if (encoded === undefined) throw new Error('设置不能序列化')
        const parsed: unknown = JSON.parse(encoded)
        if (validateRef.current && !validateRef.current(parsed)) throw new Error('设置不能安全保存')
        return { key, value: parsed as T, error: base.error, pending: true }
      } catch (cause) {
        return { ...base, pending: false, error: `未应用此设置：${cause instanceof Error ? cause.message : '设置值无效'}` }
      }
    })
  }, [key, read])

  return { value: state.value, setValue, error: state.error }
}
