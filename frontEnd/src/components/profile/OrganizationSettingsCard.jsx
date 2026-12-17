import { useState } from 'react'
import { Building2, Loader2, Save, UploadCloud } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../hooks/useCatalog'
import { useUpdateOrganization } from '../../hooks/useOrganizations'
import { getErrorMessage } from '../../lib/api'
import { localizeOptions } from '../../lib/enums'

export function OrganizationSettingsCard({ organization }) {
  const { t } = useTranslation()
  const { data: catalog } = useCatalog()
  const updateOrganization = useUpdateOrganization()
  const [form, setForm] = useState({
    name: organization.name || '',
    description: organization.description || '',
    industry: organization.industry || '',
    company_size: organization.company_size || '',
    founded_year: organization.founded_year ? String(organization.founded_year) : '',
    region: organization.region || '',
    address: organization.address || '',
    website: organization.website || '',
    email: organization.email || '',
    phone: organization.phone || '',
  })
  const [logo, setLogo] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      toast.error(t('profile.nameRequired'))
      return
    }
    try {
      await updateOrganization.mutateAsync({
        id: organization.id,
        ...form,
        name: form.name.trim(),
        description: form.description.trim() || null,
        industry: form.industry.trim() || null,
        company_size: form.company_size || null,
        founded_year: form.founded_year ? Number(form.founded_year) : null,
        region: form.region.trim() || null,
        address: form.address.trim() || null,
        website: form.website.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        logo,
        remove_logo: removeLogo,
      })
      setLogo(null)
      setRemoveLogo(false)
      toast.success(t('profile.updated'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.updateError')))
    }
  }

  return (
    <section className="card p-6">
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-[18px] w-[18px] text-slate-400" />
          <h2 className="text-base font-semibold text-slate-900">{t('profile.organizationSettings')}</h2>
        </div>
        <p className="mt-1 text-sm leading-6 text-slate-500">{t('profile.organizationSettingsDesc')}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {organization.logo && !removeLogo ? (
          <div className="flex items-center gap-3">
            <img src={organization.logo} alt={organization.name} className="h-14 w-14 rounded-xl object-cover ring-1 ring-slate-200" />
            <button
              type="button"
              onClick={() => setRemoveLogo(true)}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              {t('profile.removePhoto')}
            </button>
          </div>
        ) : null}
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-600 hover:border-brand-300">
          <UploadCloud className="h-4 w-4" />
          {logo ? logo.name : t('profile.changePhoto')}
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0] || null
              event.target.value = ''
              if (file) {
                setLogo(file)
                setRemoveLogo(false)
              }
            }}
          />
        </label>
        <div>
          <label htmlFor={`org-name-${organization.id}`} className="field-label">{t('profile.fullName')}</label>
          <input id={`org-name-${organization.id}`} type="text" value={form.name} onChange={(event) => update('name', event.target.value)} className="field-input" required />
        </div>
        <div>
          <label htmlFor={`org-industry-${organization.id}`} className="field-label">{t('companies.industry')}</label>
          <input id={`org-industry-${organization.id}`} type="text" value={form.industry} onChange={(event) => update('industry', event.target.value)} className="field-input" />
        </div>
        <div>
          <label htmlFor={`org-size-${organization.id}`} className="field-label">{t('companies.companySize')}</label>
          <select id={`org-size-${organization.id}`} value={form.company_size} onChange={(event) => update('company_size', event.target.value)} className="field-select">
            <option value="">—</option>
            {localizeOptions(t, 'companySize', catalog?.company_sizes).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`org-founded-${organization.id}`} className="field-label">{t('companies.founded')}</label>
            <input id={`org-founded-${organization.id}`} type="number" min="1800" max="2100" value={form.founded_year} onChange={(event) => update('founded_year', event.target.value)} className="field-input" />
          </div>
          <div>
            <label htmlFor={`org-region-${organization.id}`} className="field-label">{t('companies.location')}</label>
            <input id={`org-region-${organization.id}`} type="text" value={form.region} onChange={(event) => update('region', event.target.value)} className="field-input" />
          </div>
        </div>
        <div>
          <label htmlFor={`org-address-${organization.id}`} className="field-label">{t('profile.location')}</label>
          <input id={`org-address-${organization.id}`} type="text" value={form.address} onChange={(event) => update('address', event.target.value)} className="field-input" />
        </div>
        <div>
          <label htmlFor={`org-website-${organization.id}`} className="field-label">{t('profile.website')}</label>
          <input id={`org-website-${organization.id}`} type="url" value={form.website} onChange={(event) => update('website', event.target.value)} className="field-input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`org-email-${organization.id}`} className="field-label">{t('companies.email')}</label>
            <input id={`org-email-${organization.id}`} type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className="field-input" />
          </div>
          <div>
            <label htmlFor={`org-phone-${organization.id}`} className="field-label">{t('companies.phone')}</label>
            <input id={`org-phone-${organization.id}`} type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} className="field-input" />
          </div>
        </div>
        <div>
          <label htmlFor={`org-description-${organization.id}`} className="field-label">{t('companies.about')}</label>
          <textarea id={`org-description-${organization.id}`} rows={4} value={form.description} onChange={(event) => update('description', event.target.value)} className="field-textarea" />
        </div>
        <button
          type="submit"
          disabled={updateOrganization.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {updateOrganization.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t('profile.saveChanges')}
        </button>
      </form>
    </section>
  )
}
