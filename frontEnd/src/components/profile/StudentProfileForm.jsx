import { useEffect, useState } from 'react'
import { GraduationCap, Loader2, Plus, Save, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../hooks/useCatalog'
import { useUpdateProfile } from '../../hooks/useProfile'
import { getErrorMessage } from '../../lib/api'
import { localizeOptions } from '../../lib/enums'

function splitList(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function toState(profile) {
  return {
    institution: profile?.institution || '',
    field_of_study: profile?.field_of_study || '',
    degree: profile?.degree || '',
    current_academic_year: profile?.current_academic_year || '',
    graduation_year: profile?.graduation_year ? String(profile.graduation_year) : '',
    desired_internship_type: profile?.desired_internship_type || '',
    internship_availability_date: profile?.internship_availability_date || '',
    internship_duration_months: profile?.internship_duration_months
      ? String(profile.internship_duration_months)
      : '',
    technical_skills: (profile?.technical_skills || []).join(', '),
    soft_skills: (profile?.soft_skills || []).join(', '),
    languages: profile?.languages?.length
      ? profile.languages.map((language) => ({ ...language }))
      : [],
    academic_projects: profile?.academic_projects?.length
      ? profile.academic_projects.map((project) => ({ ...project }))
      : [],
    experiences: profile?.experiences?.length
      ? profile.experiences.map((experience) => ({ ...experience }))
      : [],
    github_url: profile?.github_url || '',
    linkedin_url: profile?.linkedin_url || '',
    portfolio_url: profile?.portfolio_url || '',
  }
}

export function StudentProfileForm({ profile }) {
  const { t } = useTranslation()
  const { data: catalog } = useCatalog()
  const updateProfile = useUpdateProfile()
  const [form, setForm] = useState(() => toState(profile))

  useEffect(() => {
    setForm(toState(profile))
  }, [profile?.id])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateListItem(field, index, key, value) {
    setForm((current) => {
      const next = [...(current[field] || [])]
      next[index] = { ...next[index], [key]: value }
      return { ...current, [field]: next }
    })
  }

  function addListItem(field, item) {
    setForm((current) => ({ ...current, [field]: [...(current[field] || []), item] }))
  }

  function removeListItem(field, index) {
    setForm((current) => ({
      ...current,
      [field]: (current[field] || []).filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    try {
      await updateProfile.mutateAsync({
        name: profile.name,
        institution: form.institution.trim() || null,
        field_of_study: form.field_of_study.trim() || null,
        degree: form.degree.trim() || null,
        current_academic_year: form.current_academic_year.trim() || null,
        graduation_year: form.graduation_year ? Number(form.graduation_year) : null,
        desired_internship_type: form.desired_internship_type || null,
        internship_availability_date: form.internship_availability_date || null,
        internship_duration_months: form.internship_duration_months
          ? Number(form.internship_duration_months)
          : null,
        technical_skills: splitList(form.technical_skills),
        soft_skills: splitList(form.soft_skills),
        languages: form.languages.filter((language) => language.language?.trim()),
        academic_projects: form.academic_projects.filter((project) => project.title?.trim()),
        experiences: form.experiences.filter((experience) => experience.title?.trim()),
        github_url: form.github_url.trim() || null,
        linkedin_url: form.linkedin_url.trim() || null,
        portfolio_url: form.portfolio_url.trim() || null,
      })
      toast.success(t('profile.updated'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.updateError')))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card p-6 sm:p-8">
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <GraduationCap className="h-[18px] w-[18px] text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">{t('profile.studentInfo')}</h2>
        </div>
        <p className="mt-1 text-sm leading-6 text-slate-500">{t('profile.studentInfoDesc')}</p>
      </div>

      <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-institution" className="field-label">
            {t('profile.institution')}
          </label>
          <input
            id="profile-institution"
            type="text"
            value={form.institution}
            onChange={(event) => update('institution', event.target.value)}
            placeholder={t('profile.institutionPlaceholder')}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-field" className="field-label">
            {t('profile.fieldOfStudy')}
          </label>
          <input
            id="profile-field"
            type="text"
            value={form.field_of_study}
            onChange={(event) => update('field_of_study', event.target.value)}
            placeholder={t('profile.fieldOfStudyPlaceholder')}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-degree" className="field-label">
            {t('profile.degree')}
          </label>
          <input
            id="profile-degree"
            type="text"
            value={form.degree}
            onChange={(event) => update('degree', event.target.value)}
            placeholder={t('profile.degreePlaceholder')}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-year" className="field-label">
            {t('profile.currentAcademicYear')}
          </label>
          <input
            id="profile-year"
            type="text"
            value={form.current_academic_year}
            onChange={(event) => update('current_academic_year', event.target.value)}
            placeholder={t('profile.currentAcademicYearPlaceholder')}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-graduation" className="field-label">
            {t('profile.graduationYear')}
          </label>
          <input
            id="profile-graduation"
            type="number"
            min="1990"
            max="2100"
            value={form.graduation_year}
            onChange={(event) => update('graduation_year', event.target.value)}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-desired-internship" className="field-label">
            {t('profile.desiredInternship')}
          </label>
          <select
            id="profile-desired-internship"
            value={form.desired_internship_type}
            onChange={(event) => update('desired_internship_type', event.target.value)}
            className="field-select"
          >
            <option value="">{t('offerFilters.anyCategory')}</option>
            {localizeOptions(t, 'internshipCategory', catalog?.internship_categories).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="profile-availability" className="field-label">
            {t('profile.availabilityDate')}
          </label>
          <input
            id="profile-availability"
            type="date"
            value={form.internship_availability_date}
            onChange={(event) => update('internship_availability_date', event.target.value)}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-duration" className="field-label">
            {t('profile.internshipDuration')}
          </label>
          <input
            id="profile-duration"
            type="number"
            min="1"
            max="24"
            value={form.internship_duration_months}
            onChange={(event) => update('internship_duration_months', event.target.value)}
            className="field-input"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="profile-technical-skills" className="field-label">
            {t('profile.technicalSkills')}
          </label>
          <input
            id="profile-technical-skills"
            type="text"
            value={form.technical_skills}
            onChange={(event) => update('technical_skills', event.target.value)}
            placeholder="React, Laravel, SQL…"
            className="field-input"
          />
          <p className="mt-1.5 text-xs text-slate-500">{t('profile.technicalSkillsHint')}</p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="profile-soft-skills" className="field-label">
            {t('profile.softSkills')}
          </label>
          <input
            id="profile-soft-skills"
            type="text"
            value={form.soft_skills}
            onChange={(event) => update('soft_skills', event.target.value)}
            placeholder="Teamwork, Communication…"
            className="field-input"
          />
          <p className="mt-1.5 text-xs text-slate-500">{t('profile.softSkillsHint')}</p>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{t('profile.languages')}</h3>
          <button
            type="button"
            onClick={() => addListItem('languages', { language: '', level: 'INTERMEDIATE' })}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('profile.addLanguage')}
          </button>
        </div>
        <div className="mt-2 space-y-2">
          {form.languages.map((language, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={language.language || ''}
                onChange={(event) => updateListItem('languages', index, 'language', event.target.value)}
                placeholder={t('profile.language')}
                className="field-input min-w-0 flex-1"
              />
              <select
                value={language.level || 'INTERMEDIATE'}
                onChange={(event) => updateListItem('languages', index, 'level', event.target.value)}
                className="field-select w-40"
              >
                {localizeOptions(t, 'languageLevel', catalog?.language_levels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeListItem('languages', index)}
                aria-label={t('common.delete')}
                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{t('profile.academicProjects')}</h3>
          <button
            type="button"
            onClick={() => addListItem('academic_projects', { title: '', description: '', link: '', year: '' })}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('profile.addProject')}
          </button>
        </div>
        <div className="mt-2 space-y-3">
          {form.academic_projects.map((project, index) => (
            <div key={index} className="rounded-xl border border-slate-200 p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={project.title || ''}
                  onChange={(event) => updateListItem('academic_projects', index, 'title', event.target.value)}
                  placeholder={t('profile.projectTitle')}
                  className="field-input sm:col-span-2"
                />
                <input
                  type="text"
                  value={project.year || ''}
                  onChange={(event) => updateListItem('academic_projects', index, 'year', event.target.value)}
                  placeholder={t('profile.projectYear')}
                  className="field-input"
                />
                <textarea
                  rows={2}
                  value={project.description || ''}
                  onChange={(event) => updateListItem('academic_projects', index, 'description', event.target.value)}
                  placeholder={t('profile.projectDescription')}
                  className="field-textarea sm:col-span-2"
                />
                <div className="flex items-start gap-2">
                  <input
                    type="url"
                    value={project.link || ''}
                    onChange={(event) => updateListItem('academic_projects', index, 'link', event.target.value)}
                    placeholder={t('profile.projectLink')}
                    className="field-input"
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem('academic_projects', index)}
                    aria-label={t('common.delete')}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{t('profile.experiences')}</h3>
          <button
            type="button"
            onClick={() => addListItem('experiences', { title: '', organization: '', start_date: '', end_date: '', description: '' })}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('profile.addExperience')}
          </button>
        </div>
        <div className="mt-2 space-y-3">
          {form.experiences.map((experience, index) => (
            <div key={index} className="rounded-xl border border-slate-200 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={experience.title || ''}
                  onChange={(event) => updateListItem('experiences', index, 'title', event.target.value)}
                  placeholder={t('profile.experienceTitle')}
                  className="field-input"
                />
                <input
                  type="text"
                  value={experience.organization || ''}
                  onChange={(event) => updateListItem('experiences', index, 'organization', event.target.value)}
                  placeholder={t('profile.experienceOrg')}
                  className="field-input"
                />
                <input
                  type="text"
                  value={experience.start_date || ''}
                  onChange={(event) => updateListItem('experiences', index, 'start_date', event.target.value)}
                  placeholder={t('profile.startDate')}
                  className="field-input"
                />
                <input
                  type="text"
                  value={experience.end_date || ''}
                  onChange={(event) => updateListItem('experiences', index, 'end_date', event.target.value)}
                  placeholder={t('profile.endDate')}
                  className="field-input"
                />
                <textarea
                  rows={2}
                  value={experience.description || ''}
                  onChange={(event) => updateListItem('experiences', index, 'description', event.target.value)}
                  placeholder={t('profile.experienceDescription')}
                  className="field-textarea sm:col-span-2"
                />
              </div>
              <button
                type="button"
                onClick={() => removeListItem('experiences', index)}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('common.delete')}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-900">{t('profile.professionalLinks')}</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="profile-github" className="field-label">{t('profile.githubUrl')}</label>
            <input
              id="profile-github"
              type="url"
              value={form.github_url}
              onChange={(event) => update('github_url', event.target.value)}
              placeholder="https://github.com/…"
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="profile-linkedin" className="field-label">{t('profile.linkedinUrl')}</label>
            <input
              id="profile-linkedin"
              type="url"
              value={form.linkedin_url}
              onChange={(event) => update('linkedin_url', event.target.value)}
              placeholder="https://linkedin.com/in/…"
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="profile-portfolio" className="field-label">{t('profile.portfolioUrl')}</label>
            <input
              id="profile-portfolio"
              type="url"
              value={form.portfolio_url}
              onChange={(event) => update('portfolio_url', event.target.value)}
              placeholder="https://…"
              className="field-input"
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
        <button
          type="submit"
          disabled={updateProfile.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {updateProfile.isPending ? t('profile.saving') : t('profile.saveChanges')}
        </button>
      </div>
    </form>
  )
}
