'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Heart } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type Mode = 'sign-in' | 'sign-up'

export function AuthForm() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('sign-up')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, startTransition] = useTransition()

  function switchMode() {
    setError('')
    setShowPassword(false)
    setMode((current) => (current === 'sign-up' ? 'sign-in' : 'sign-up'))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = String(formData.get('name') ?? '').trim()
    const email = String(formData.get('email') ?? '').trim()
    const password = String(formData.get('password') ?? '')
    setError('')

    if (mode === 'sign-up' && !name) {
      setError('Tell us what to call you first.')
      return
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.')
      return
    }

    startTransition(async () => {
      try {
        const result =
          mode === 'sign-up'
            ? await authClient.signUp.email({ name, email, password })
            : await authClient.signIn.email({ email, password })

        if (result.error) {
          setError(
            mode === 'sign-up'
              ? 'We couldn’t create your archive with those details. Try another email or a longer password.'
              : 'That email and password didn’t match. Check them and try again.',
          )
          return
        }

        router.replace('/')
        router.refresh()
      } catch {
        setError('Something went wrong on the way. Check your connection and try again.')
      }
    })
  }

  return (
    <main className="auth-screen">
      <section className="auth-panel" aria-labelledby="auth-heading">
        <div className="brand-mark" aria-hidden>
          <Heart size={19} fill="currentColor" />
        </div>
        <p className="eyebrow">A LITTLE ARCHIVE</p>
        <h1 id="auth-heading">
          Keep the things
          <br />
          you love close.
        </h1>
        <p className="auth-description">
          A quiet place for favorite things, little moments, and all the details you want to remember.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'sign-up' ? (
            <div className="auth-name-field">
              <label htmlFor="auth-name">Your name</label>
              <input
                id="auth-name"
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                placeholder="Ada"
              />
            </div>
          ) : null}

          <label htmlFor="auth-email">Email address</label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@example.com"
          />

          <label htmlFor="auth-password">Password</label>
          <div className="password-wrap">
            <input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
              minLength={8}
              required
              placeholder={mode === 'sign-up' ? 'At least 8 characters' : 'Your password'}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            </button>
          </div>

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <button className="auth-submit" type="submit" disabled={pending}>
            {pending ? 'One moment…' : mode === 'sign-up' ? 'Make your archive' : 'Sign in'}
            {pending ? <span className="spinner" aria-hidden /> : <ArrowRight size={17} aria-hidden />}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'sign-up' ? 'Already have a little archive?' : 'New around here?'}{' '}
          <button type="button" onClick={switchMode}>
            {mode === 'sign-up' ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <p className="auth-footnote">Just for you. Your notes stay yours.</p>
      </section>
    </main>
  )
}
