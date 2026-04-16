declare module 'papaparse' {
  export interface ParseConfig<T> {
    header?: boolean
    skipEmptyLines?: boolean
    complete?: (results: ParseResult<T>) => void
    error?: (error: Error) => void
  }

  export interface ParseResult<T> {
    data: T[]
    errors: Error[]
    meta: {
      delimiter: string
      linebreak: string
      aborted: boolean
      truncated: boolean
      cursor: number
      fields?: string[]
    }
  }

  export function parse<T>(input: string, config?: ParseConfig<T>): void

  export function unparse(data: { fields?: string[]; data?: unknown[][] }): string
}
