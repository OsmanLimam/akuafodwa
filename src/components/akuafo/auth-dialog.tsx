'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import { api, storeSessionToken } from '@/lib/api'
import type { ApiUser } from '@/lib/types'
import { useApp } from './store'
import { DemoHint } from './misc'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Loader2, Mail, Lock, Eye, EyeOff, User, Phone, Sprout, ArrowLeftRight, Boxes, ShoppingBasket, Factory, UtensilsCrossed, Building2, Truck, Tag } from 'lucide-react'
import { SELLER_TYPES } from '@/lib/types'
import { cn } from '@/lib/utils'

/* Icons for the "I am joining as…" role chips (order matches SELLER_TYPES). */
const ROLE_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  FARMER: Sprout,
  TRADER: ArrowLeftRight,
  WHOLESALER: Boxes,
  RETAILER: ShoppingBasket,
  PROCESSOR: Factory,
  RESTAURANT: UtensilsCrossed,
  INSTITUTION: Building2,
  LOGISTICS: Truck,
  OTHER: Tag,
}

export function AuthDialog() {
  const {
    authOpen,
    authMode,
    closeAuth,
    setAuthMode,
    applyUser,
    runPendingAction,
    navigate,
    t,
  } = useApp()

  const handleSuccess = (user: ApiUser, registered: boolean) => {
    // Apply the session user directly from the response: works even when
    // cookies and storage are blocked, and skips a fragile /api/auth/me round-trip.
    applyUser(user)
    // Resume whatever the user was trying to do (offer dialog, save, etc.)
    // before closeAuth() clears the queue. Returns true if something was resumed.
    const resumed = runPendingAction()
    closeAuth()
    if (registered) {
      toast.success(`Akwaaba, ${user.name.split(' ')[0]}! Your account is ready. 🎉`)
      if (!resumed) navigate('/sell')
    } else {
      toast.success(`Akwaaba, ${user.name.split(' ')[0]}! 👋`)
    }
  }

  return (
    <Dialog open={authOpen} onOpenChange={(v) => !v && closeAuth()}>
      <DialogContent className="rounded-3xl sm:max-w-md overflow-hidden p-0">
        <div className="h-1.5 kente-stripes" aria-hidden="true" />

        <div className="px-6 pb-6 pt-5">
          {/* Branded header */}
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="relative h-14 w-14 overflow-hidden rounded-2xl ring-2 ring-[#FBC02D]/50 shadow-lg">
              <Image src="/logo.svg" alt="AkuafoDwa logo" fill sizes="56px" className="object-cover" />
            </span>
            <span className="font-brand text-xl font-bold leading-none text-primary dark:text-[#EDF7EE]">
              Akuafo<span className="italic text-[#FBC02D]">Dwa</span>
            </span>
          </div>

          <DialogHeader className="mt-3 text-center sm:text-center">
            <DialogTitle className="text-2xl font-bold tracking-tight text-foreground">
              {authMode === 'login' ? t('welcome_back') : t('join_free')}
            </DialogTitle>
            <DialogDescription className="mx-auto max-w-xs">
              {authMode === 'login'
                ? 'Sign in to make offers, manage listings and close deals.'
                : 'Buy, sell and negotiate farm produce across all 16 regions of Ghana.'}
            </DialogDescription>
          </DialogHeader>

          <Tabs value={authMode} onValueChange={(v) => setAuthMode(v as 'login' | 'register')} className="mt-4">
            <TabsList className="w-full rounded-full bg-muted p-1">
              <TabsTrigger value="login" className="flex-1 rounded-full text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                {t('sign_in')}
              </TabsTrigger>
              <TabsTrigger value="register" className="flex-1 rounded-full text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                {t('create_account')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-4">
              <LoginForm onSuccess={(user) => handleSuccess(user, false)} />
            </TabsContent>

            <TabsContent value="register" className="mt-4">
              <RegisterForm onSuccess={(user) => handleSuccess(user, true)} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ---------- Shared field primitives ---------- */

function FieldIcon({ icon: Icon }: { icon: React.ComponentType<{ size?: number; className?: string }> }) {
  return <Icon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
}

function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
  required,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  autoComplete: string
  minLength?: number
  required?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <FieldIcon icon={Lock} />
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 h-11 bg-background pl-10 pr-11"
        autoComplete={autoComplete}
        minLength={minLength}
        required={required}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-[calc(50%+3px)] -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

/* ---------- Sign in ---------- */

function LoginForm({ onSuccess }: { onSuccess: (u: ApiUser) => void }) {
  const { t } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const data = await api<{ user: ApiUser; token?: string }>('/api/auth/login', {
        method: 'POST',
        json: { email, password },
      })
      if (data.token) storeSessionToken(data.token)
      onSuccess(data.user)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label htmlFor="li-email">{t('email')}</Label>
        <div className="relative">
          <FieldIcon icon={Mail} />
          <Input
            id="li-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 h-11 bg-background pl-10"
            autoComplete="email"
            required
          />
        </div>
      </div>
      <div>
        <Label htmlFor="li-pass">{t('password')}</Label>
        <PasswordField
          id="li-pass"
          value={password}
          onChange={setPassword}
          placeholder="Your password"
          autoComplete="current-password"
          required
        />
      </div>
      <Button type="submit" disabled={busy} className="h-11 w-full rounded-full bg-primary font-semibold text-primary-foreground hover:bg-forest-deep text-[15px]">
        {busy ? <Loader2 size={16} className="mx-auto animate-spin" /> : t('sign_in')}
      </Button>
      <DemoHint onFill={(e, p) => { setEmail(e); setPassword(p) }} />
    </form>
  )
}

/* ---------- Create account ---------- */

function RegisterForm({ onSuccess }: { onSuccess: (u: ApiUser) => void }) {
  const { t } = useApp()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [sellerType, setSellerType] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const data = await api<{ user: ApiUser; token?: string }>('/api/auth/register', {
        method: 'POST',
        json: {
          name,
          email,
          phone: phone || undefined,
          password,
          sellerType: sellerType || undefined,
        },
      })
      if (data.token) storeSessionToken(data.token)
      onSuccess(data.user)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label htmlFor="rg-name">{t('full_name')}</Label>
        <div className="relative">
          <FieldIcon icon={User} />
          <Input
            id="rg-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ama Serwaa"
            className="mt-1.5 h-11 bg-background pl-10"
            minLength={2}
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="rg-email">{t('email')}</Label>
          <div className="relative">
            <FieldIcon icon={Mail} />
            <Input
              id="rg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 h-11 bg-background pl-10"
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div>
          <Label htmlFor="rg-phone">{t('phone_number')} <span className="text-muted-foreground">(optional)</span></Label>
          <div className="relative">
            <FieldIcon icon={Phone} />
            <Input
              id="rg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="024 000 0000"
              className="mt-1.5 h-11 bg-background pl-10"
            />
          </div>
        </div>
      </div>

      <div>
        <Label>I am joining as… <span className="text-muted-foreground">(helps buyers trust you)</span></Label>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Seller type">
          {SELLER_TYPES.map((st) => {
            const Icon = ROLE_ICONS[st.value] ?? Tag
            const selected = sellerType === st.value
            return (
              <button
                key={st.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setSellerType(selected ? '' : st.value)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-medium leading-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected
                    ? 'border-primary bg-[#E8F5E9] text-primary dark:border-[#6FBF73] dark:bg-[#1B3D24] dark:text-[#D7EED9]'
                    : 'border-border bg-background text-muted-foreground hover:border-[#2E7D32]/50 hover:text-foreground'
                )}
              >
                <Icon size={17} className={selected ? 'text-[#2E7D32] dark:text-[#6FBF73]' : 'text-muted-foreground/70'} />
                {st.label}
              </button>
            )
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">Tap again to skip — you can change this later.</p>
      </div>

      <div>
        <Label htmlFor="rg-pass">{t('password')}</Label>
        <PasswordField
          id="rg-pass"
          value={password}
          onChange={setPassword}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      <Button type="submit" disabled={busy} className="h-11 w-full rounded-full bg-primary font-semibold text-primary-foreground hover:bg-forest-deep text-[15px]">
        {busy ? <Loader2 size={16} className="mx-auto animate-spin" /> : 'Create my free account'}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        One account to buy <em>and</em> sell. Farmers, traders and market women all welcome.
      </p>
    </form>
  )
}
