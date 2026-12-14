import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { TimeField } from './TimeField'

function Harness({ initial = '10:00', after }: { initial?: string; after?: string }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <TimeField label="Начало" value={v} onChange={setV} after={after} />
      <output data-testid="v">{v}</output>
    </>
  )
}

describe('TimeField', () => {
  afterEach(cleanup)

  it('принимает набранное время по Enter', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole('combobox', { name: 'Начало' })
    await user.clear(input)
    await user.type(input, '930{Enter}')
    expect(screen.getByTestId('v')).toHaveTextContent('09:30')
  })

  it('не принимает не время и возвращает прежнее', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole('combobox', { name: 'Начало' })
    await user.clear(input)
    await user.type(input, '99{Enter}')
    expect(screen.getByTestId('v')).toHaveTextContent('10:00')
    expect(input).toHaveValue('10:00')
  })

  it('выбор из списка', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('combobox', { name: 'Начало' }))
    await user.click(screen.getByRole('option', { name: '14:30' }))
    expect(screen.getByTestId('v')).toHaveTextContent('14:30')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('конец: только позже начала и с длительностью', async () => {
    const user = userEvent.setup()
    render(<Harness initial="11:00" after="10:00" />)
    await user.click(screen.getByRole('combobox', { name: 'Начало' }))
    expect(screen.queryByRole('option', { name: /^09:30/ })).toBeNull()
    expect(screen.getByRole('option', { name: /^10:30.*30 мин/ })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /^11:00.*1 ч/ })).toBeInTheDocument()
  })

  it('стрелки и Enter выбирают пункт', async () => {
    const user = userEvent.setup()
    render(<Harness initial="10:00" />)
    const input = screen.getByRole('combobox', { name: 'Начало' })
    await user.click(input)
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(screen.getByTestId('v')).toHaveTextContent('11:00')
  })
})
