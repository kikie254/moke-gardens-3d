export interface PaymentPlanInput {
  price: number
  depositPercent: number
  termMonths: number
  annualInterestPercent: number
}

export interface PaymentPlanResult {
  depositAmount: number
  loanAmount: number
  monthlyInstalment: number
  totalPayable: number
}

export function calculatePaymentPlan({
  price,
  depositPercent,
  termMonths,
  annualInterestPercent,
}: PaymentPlanInput): PaymentPlanResult {
  const safePrice = Math.max(0, price)
  const clampedDeposit = Math.max(0, Math.min(100, depositPercent))
  const safeMonths = Math.max(1, Math.round(termMonths))
  const safeRate = Math.max(0, annualInterestPercent)

  const depositAmount = (safePrice * clampedDeposit) / 100
  const loanAmount = Math.max(0, safePrice - depositAmount)

  let monthlyInstalment = 0
  if (loanAmount > 0) {
    if (safeRate === 0) {
      monthlyInstalment = loanAmount / safeMonths
    } else {
      const monthlyRate = safeRate / 100 / 12
      const factor = Math.pow(1 + monthlyRate, safeMonths)
      monthlyInstalment = (loanAmount * (monthlyRate * factor)) / (factor - 1)
    }
  }

  const totalPayable = depositAmount + monthlyInstalment * safeMonths

  return {
    depositAmount,
    loanAmount,
    monthlyInstalment,
    totalPayable,
  }
}

export function formatCurrency(
  amount: number,
  currency: string,
  locale = 'en-KE',
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`
  }
}
