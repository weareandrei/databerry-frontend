import { ErrorScreen } from '@/app/(components)/ErrorScreen'

export default function NotFound() {
  return (
    <ErrorScreen
      title="Page not found"
      message="The page you're looking for doesn't exist or has moved."
      homeHref="/"
    />
  )
}
