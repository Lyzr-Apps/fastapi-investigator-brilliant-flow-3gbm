'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent, uploadFiles, extractText } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  HiOutlineHome, HiOutlineFolder, HiOutlineShieldCheck, HiOutlineCog,
  HiOutlineSearch, HiOutlinePlus, HiOutlineFilter, HiOutlineDocumentText,
  HiOutlineUpload, HiOutlineUserCircle, HiOutlineChevronRight,
  HiOutlineBell, HiOutlineMenu, HiOutlineX, HiOutlineChevronDown,
  HiOutlineClipboardList, HiOutlineEye, HiOutlineRefresh,
  HiOutlineTrendingUp, HiOutlineTrendingDown, HiOutlineCalendar,
  HiOutlineExclamation, HiOutlineCheckCircle, HiOutlineClock,
  HiOutlineArchive, HiOutlineTrash, HiOutlinePencil, HiOutlineDuplicate,
  HiOutlineGlobe, HiOutlineLightBulb, HiOutlineLink, HiOutlineTag,
  HiOutlineChevronUp
} from 'react-icons/hi'
import {
  FiUser, FiUsers, FiPhone, FiTruck, FiMapPin, FiCreditCard,
  FiFile, FiHash, FiAlertTriangle, FiActivity, FiDatabase,
  FiShield, FiLock, FiUnlock, FiCopy, FiDownload, FiChevronLeft,
  FiTarget, FiLayers, FiZap, FiBookOpen, FiGrid, FiExternalLink,
  FiCheckSquare, FiSquare, FiArrowRight
} from 'react-icons/fi'

// ---- CONSTANTS ----
const AGENT_IDS = {
  caseManagement: '69985b0fc32baa328efdb28f',
  entityIntelligence: '69985b0f9cb8e41088ffb138',
  evidenceProcessor: '69985b0fafc03b530a0273e7',
  auditCompliance: '69985b0fd956b79390da1615',
  evidenceDiscovery: '6999bda5d6e885c792a4d549',
}

const AGENTS_INFO = [
  { id: AGENT_IDS.caseManagement, name: 'Case Management Agent', purpose: 'Create, update, and manage investigative cases' },
  { id: AGENT_IDS.entityIntelligence, name: 'Entity Intelligence Agent', purpose: 'Add and manage entities linked to cases' },
  { id: AGENT_IDS.evidenceProcessor, name: 'Evidence Processor Agent', purpose: 'Process and catalog evidence files' },
  { id: AGENT_IDS.auditCompliance, name: 'Audit & Compliance Agent', purpose: 'Query audit logs and compliance questions' },
  { id: AGENT_IDS.evidenceDiscovery, name: 'Evidence Discovery Agent', purpose: 'Search public data sources, extract entities, rank relevance, and generate AI insights' },
]

// ---- TYPES ----
interface CaseItem {
  case_id: string
  title: string
  status: string
  summary: string
  creator: string
  created_at: string
  updated_at: string
  assigned_to: string
  entity_count: number
  evidence_count: number
  entities: EntityItem[]
  evidence: EvidenceItem[]
}

interface EntityItem {
  entity_id: string
  name: string
  type: string
  case_id: string
  created_at: string
  metadata: string
  metadata_preview: string
}

interface EvidenceItem {
  evidence_id: string
  file_name: string
  file_hash: string
  file_size: number
  case_id: string
  source: string
  reliability_score: number
  created_at: string
  metadata: string
}

interface AuditEntry {
  log_id: string
  timestamp: string
  user: string
  action: string
  object_type: string
  object_id: string
  details: string
}

interface AnomalyItem {
  type: string
  description: string
  severity: string
  timestamp: string
}

interface DiscoveryExtractedEntity {
  name: string
  type: string
}

interface DiscoveryResult {
  result_id: string
  source_name: string
  title: string
  snippet: string
  date: string
  url: string
  extracted_entities: DiscoveryExtractedEntity[]
  relevance_score: number
  cluster_id: string
  metadata: string
  selected?: boolean
}

interface DiscoveryCluster {
  cluster_id: string
  label: string
  result_count: number
  common_entities: string[]
}

interface RecurringEntity {
  name: string
  type: string
  occurrence_count: number
  sources: string[]
}

interface CrossSourceConnection {
  entity: string
  sources: string[]
  significance: string
}

interface DiscoveryAIInsights {
  summary: string
  recurring_entities: RecurringEntity[]
  cross_source_connections: CrossSourceConnection[]
  suggested_followups: string[]
  confidence_level: number
  significant_patterns: string[]
}

interface DiscoverySession {
  session_id: string
  search_query: string
  sources_queried: string[]
  results: DiscoveryResult[]
  clusters: DiscoveryCluster[]
  ai_insights: DiscoveryAIInsights | null
  total_results: number
  created_at: string
}

type ViewType = 'dashboard' | 'cases' | 'case-detail' | 'audit' | 'settings' | 'discovery'

// ---- GLASS CARD CLASS ----
const glassCard = "bg-card/85 backdrop-blur-[8px] border border-[rgba(255,255,255,0.08)] rounded-[0.625rem] shadow-md"

// ---- HELPERS ----
function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10)
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function formatTimestamp(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

function truncateHash(hash: string): string {
  if (!hash || hash.length <= 20) return hash || ''
  return hash.substring(0, 8) + '...' + hash.substring(hash.length - 8)
}

function getStatusBadgeClass(status: string): string {
  const s = (status || '').toLowerCase()
  if (s === 'open') return 'bg-accent/20 text-accent border border-accent/30'
  if (s === 'in_progress' || s === 'in progress') return 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
  if (s === 'closed') return 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
  if (s === 'archived') return 'bg-muted text-muted-foreground border border-border'
  return 'bg-secondary text-secondary-foreground border border-border'
}

function getEntityIcon(type: string) {
  const t = (type || '').toLowerCase()
  if (t === 'person') return <FiUser className="h-4 w-4" />
  if (t === 'business') return <FiUsers className="h-4 w-4" />
  if (t === 'phone') return <FiPhone className="h-4 w-4" />
  if (t === 'vehicle') return <FiTruck className="h-4 w-4" />
  if (t === 'location') return <FiMapPin className="h-4 w-4" />
  if (t === 'account') return <FiCreditCard className="h-4 w-4" />
  return <FiDatabase className="h-4 w-4" />
}

function getReliabilityColor(score: number): string {
  if (score <= 30) return 'bg-red-500'
  if (score <= 60) return 'bg-yellow-500'
  return 'bg-accent'
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ---- SAMPLE DATA ----
function getSampleCases(): CaseItem[] {
  return [
    {
      case_id: 'CSE-2024-001',
      title: 'Financial Fraud Investigation - Apex Holdings',
      status: 'open',
      summary: 'Investigation into suspected wire fraud and money laundering activities connected to Apex Holdings LLC. Multiple suspicious transactions identified across offshore accounts.',
      creator: 'Agent Torres',
      created_at: '2024-11-15T09:30:00Z',
      updated_at: '2024-12-20T14:15:00Z',
      assigned_to: 'Agent Torres',
      entity_count: 5,
      evidence_count: 12,
      entities: [
        { entity_id: 'ENT-001', name: 'John Mercer', type: 'person', case_id: 'CSE-2024-001', created_at: '2024-11-16T10:00:00Z', metadata: '{"role":"CEO","dob":"1972-03-15"}', metadata_preview: 'CEO, DOB: 1972-03-15' },
        { entity_id: 'ENT-002', name: 'Apex Holdings LLC', type: 'business', case_id: 'CSE-2024-001', created_at: '2024-11-16T10:05:00Z', metadata: '{"ein":"12-3456789","state":"Delaware"}', metadata_preview: 'EIN: 12-3456789' },
        { entity_id: 'ENT-003', name: '+1-555-0199', type: 'phone', case_id: 'CSE-2024-001', created_at: '2024-11-17T08:00:00Z', metadata: '{"carrier":"Verizon","registered_to":"John Mercer"}', metadata_preview: 'Carrier: Verizon' },
      ],
      evidence: [
        { evidence_id: 'EVD-001', file_name: 'bank_statements_q3.pdf', file_hash: 'a1b2c3d4e5f6789012345678abcdef01a1b2c3d4e5f6789012345678abcdef01', file_size: 2458000, case_id: 'CSE-2024-001', source: 'subpoena', reliability_score: 95, created_at: '2024-11-18T12:00:00Z', metadata: '{"pages":48}' },
        { evidence_id: 'EVD-002', file_name: 'wire_transfer_records.xlsx', file_hash: 'f0e1d2c3b4a5968778695a4b3c2d1e0ff0e1d2c3b4a5968778695a4b3c2d1e0f', file_size: 1024000, case_id: 'CSE-2024-001', source: 'informant', reliability_score: 72, created_at: '2024-11-20T09:30:00Z', metadata: '{"entries":156}' },
        { evidence_id: 'EVD-003', file_name: 'surveillance_report.docx', file_hash: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d', file_size: 560000, case_id: 'CSE-2024-001', source: 'field_agent', reliability_score: 88, created_at: '2024-12-01T16:45:00Z', metadata: '{"agent":"Torres"}' },
      ],
    },
    {
      case_id: 'CSE-2024-002',
      title: 'Cybersecurity Breach - DataFlow Inc',
      status: 'in_progress',
      summary: 'Investigation of unauthorized data access at DataFlow Inc. Customer PII potentially compromised. Tracing attack vectors and threat actors.',
      creator: 'Agent Kim',
      created_at: '2024-12-01T08:00:00Z',
      updated_at: '2024-12-19T11:30:00Z',
      assigned_to: 'Agent Kim',
      entity_count: 3,
      evidence_count: 8,
      entities: [
        { entity_id: 'ENT-004', name: 'DataFlow Inc', type: 'business', case_id: 'CSE-2024-002', created_at: '2024-12-01T08:30:00Z', metadata: '{"sector":"Technology"}', metadata_preview: 'Sector: Technology' },
      ],
      evidence: [
        { evidence_id: 'EVD-004', file_name: 'firewall_logs.csv', file_hash: '99887766554433221100aabbccddeeff99887766554433221100aabbccddeeff', file_size: 45000000, case_id: 'CSE-2024-002', source: 'system_logs', reliability_score: 99, created_at: '2024-12-02T07:00:00Z', metadata: '{"entries":500000}' },
      ],
    },
    {
      case_id: 'CSE-2024-003',
      title: 'Insurance Fraud Ring - Multi-State',
      status: 'closed',
      summary: 'Multi-state insurance fraud ring involving staged accidents and fraudulent medical claims. Successfully prosecuted 4 out of 7 suspects.',
      creator: 'Agent Martinez',
      created_at: '2024-08-10T14:00:00Z',
      updated_at: '2024-11-30T17:00:00Z',
      assigned_to: 'Agent Martinez',
      entity_count: 7,
      evidence_count: 22,
      entities: [],
      evidence: [],
    },
    {
      case_id: 'CSE-2024-004',
      title: 'Corporate Espionage - TechVault Solutions',
      status: 'open',
      summary: 'Suspected theft of proprietary algorithms by former employee. Digital forensics pending on recovered devices.',
      creator: 'Agent Chen',
      created_at: '2024-12-10T10:00:00Z',
      updated_at: '2024-12-18T09:00:00Z',
      assigned_to: 'Agent Chen',
      entity_count: 2,
      evidence_count: 5,
      entities: [],
      evidence: [],
    },
  ]
}

function getSampleAuditEntries(): AuditEntry[] {
  return [
    { log_id: 'AUD-001', timestamp: '2024-12-20T14:15:00Z', user: 'Agent Torres', action: 'UPDATE', object_type: 'case', object_id: 'CSE-2024-001', details: 'Updated case status and added new evidence' },
    { log_id: 'AUD-002', timestamp: '2024-12-20T13:00:00Z', user: 'Agent Kim', action: 'CREATE', object_type: 'entity', object_id: 'ENT-005', details: 'Added suspect entity to cybersecurity case' },
    { log_id: 'AUD-003', timestamp: '2024-12-19T16:30:00Z', user: 'Agent Torres', action: 'UPLOAD', object_type: 'evidence', object_id: 'EVD-003', details: 'Uploaded surveillance report' },
    { log_id: 'AUD-004', timestamp: '2024-12-19T11:30:00Z', user: 'Agent Kim', action: 'UPDATE', object_type: 'case', object_id: 'CSE-2024-002', details: 'Updated case progress notes' },
    { log_id: 'AUD-005', timestamp: '2024-12-18T09:00:00Z', user: 'Agent Chen', action: 'CREATE', object_type: 'case', object_id: 'CSE-2024-004', details: 'Created corporate espionage investigation case' },
    { log_id: 'AUD-006', timestamp: '2024-12-17T15:45:00Z', user: 'Agent Martinez', action: 'CLOSE', object_type: 'case', object_id: 'CSE-2024-003', details: 'Case closed with successful prosecution' },
    { log_id: 'AUD-007', timestamp: '2024-12-16T10:20:00Z', user: 'System', action: 'ALERT', object_type: 'anomaly', object_id: 'ANM-001', details: 'Unusual access pattern detected for evidence files' },
  ]
}

// ---- ERROR BOUNDARY ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- INLINE SPINNER ----
function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin h-4 w-4", className)} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  )
}

// ---- SIDEBAR ----
function Sidebar({
  currentView,
  onNavigate,
  collapsed,
  onToggle,
}: {
  currentView: ViewType
  onNavigate: (view: ViewType) => void
  collapsed: boolean
  onToggle: () => void
}) {
  const navItems = [
    { view: 'dashboard' as ViewType, label: 'Dashboard', icon: HiOutlineHome },
    { view: 'cases' as ViewType, label: 'Cases', icon: HiOutlineFolder },
    { view: 'discovery' as ViewType, label: 'Discovery', icon: HiOutlineGlobe },
    { view: 'audit' as ViewType, label: 'Audit Logs', icon: HiOutlineShieldCheck },
    { view: 'settings' as ViewType, label: 'Settings', icon: HiOutlineCog },
  ]

  return (
    <div className={cn("flex flex-col h-screen bg-[hsl(150,30%,5%)] border-r border-[hsl(150,22%,12%)] transition-all duration-300", collapsed ? "w-16" : "w-60")}>
      <div className="flex items-center gap-3 px-4 py-5 border-b border-[hsl(150,22%,12%)]">
        <div className="flex items-center justify-center w-8 h-8 rounded-[0.625rem] bg-accent/20">
          <FiShield className="h-5 w-5 text-accent" />
        </div>
        {!collapsed && <span className="text-lg font-bold tracking-tight text-foreground">InvestiGate</span>}
      </div>

      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map((item) => {
          const isActive = currentView === item.view || (item.view === 'cases' && currentView === 'case-detail') || (item.view === 'discovery' && currentView === 'discovery')
          return (
            <button
              key={item.view}
              onClick={() => onNavigate(item.view)}
              className={cn("flex items-center gap-3 w-full px-3 py-2.5 rounded-[0.625rem] text-sm font-medium transition-all duration-200", isActive ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="px-2 pb-2">
        <button onClick={onToggle} className="flex items-center justify-center w-full py-2 text-muted-foreground hover:text-foreground rounded-md transition-colors">
          {collapsed ? <HiOutlineMenu className="h-5 w-5" /> : <FiChevronLeft className="h-5 w-5" />}
        </button>
      </div>

      <div className={cn("border-t border-[hsl(150,22%,12%)] p-3", collapsed ? "flex justify-center" : "")}>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/20">
            <HiOutlineUserCircle className="h-5 w-5 text-accent" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">Lead Investigator</p>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 mt-0.5 border-accent/30 text-accent">Admin</Badge>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ---- STAT CARD ----
function StatCard({ title, value, icon, trend, trendUp }: { title: string; value: number | string; icon: React.ReactNode; trend?: string; trendUp?: boolean }) {
  return (
    <Card className={cn(glassCard, "p-0")}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{title}</p>
            <p className="text-2xl font-bold mt-1 tracking-tight">{value}</p>
            {trend && (
              <div className="flex items-center gap-1 mt-2">
                {trendUp ? <HiOutlineTrendingUp className="h-3.5 w-3.5 text-accent" /> : <HiOutlineTrendingDown className="h-3.5 w-3.5 text-red-400" />}
                <span className={cn("text-xs font-medium", trendUp ? "text-accent" : "text-red-400")}>{trend}</span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-center w-10 h-10 rounded-[0.625rem] bg-accent/10">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ---- DASHBOARD VIEW ----
function DashboardView({
  cases,
  auditEntries,
  onNavigate,
  onSelectCase,
  onOpenCreateCase,
}: {
  cases: CaseItem[]
  auditEntries: AuditEntry[]
  onNavigate: (view: ViewType) => void
  onSelectCase: (c: CaseItem) => void
  onOpenCreateCase: () => void
}) {
  const openCases = cases.filter(c => c.status === 'open').length
  const totalEntities = cases.reduce((sum, c) => sum + (c.entity_count ?? 0), 0)
  const totalEvidence = cases.reduce((sum, c) => sum + (c.evidence_count ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">Investigative operations overview</p>
        </div>
        <Button onClick={onOpenCreateCase} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
          <HiOutlinePlus className="h-4 w-4 mr-2" />
          Create Case
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Open Cases" value={openCases} icon={<HiOutlineFolder className="h-5 w-5 text-accent" />} trend="+2 this week" trendUp />
        <StatCard title="Total Entities" value={totalEntities} icon={<FiUser className="h-5 w-5 text-accent" />} trend="+8 this month" trendUp />
        <StatCard title="Evidence Items" value={totalEvidence} icon={<HiOutlineDocumentText className="h-5 w-5 text-accent" />} trend="+15 files" trendUp />
        <StatCard title="Audit Events" value={auditEntries.length} icon={<HiOutlineShieldCheck className="h-5 w-5 text-accent" />} trend="All clear" trendUp />
        <button onClick={() => onNavigate('discovery')} className="text-left">
          <StatCard title="Discovery" value="Search" icon={<HiOutlineGlobe className="h-5 w-5 text-accent" />} trend="Public data" trendUp />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <Card className={cn(glassCard, "p-0")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Recent Cases</CardTitle>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground text-xs" onClick={() => onNavigate('cases')}>View All <HiOutlineChevronRight className="h-3 w-3 ml-1" /></Button>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {cases.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">No cases yet. Create your first case to get started.</div>
              ) : (
                <div>
                  {cases.slice(0, 5).map((c) => (
                    <button key={c.case_id} onClick={() => onSelectCase(c)} className="w-full flex items-center justify-between px-6 py-3.5 hover:bg-secondary/50 transition-colors border-t border-border/50 text-left">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                          <p className="text-sm font-medium truncate">{c.title}</p>
                          <Badge className={cn("text-[10px] px-1.5 py-0", getStatusBadgeClass(c.status))}>{c.status?.replace('_', ' ') ?? 'unknown'}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{c.creator} -- {formatDate(c.created_at)}</p>
                      </div>
                      <div className="flex items-center gap-4 ml-4 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">{c.entity_count ?? 0} entities</span>
                        <span className="text-xs text-muted-foreground">{c.evidence_count ?? 0} evidence</span>
                        <HiOutlineChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className={cn(glassCard, "p-0")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground text-xs" onClick={() => onNavigate('audit')}>View All <HiOutlineChevronRight className="h-3 w-3 ml-1" /></Button>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-4">
              {auditEntries.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">No activity recorded yet.</div>
              ) : (
                <div className="relative">
                  <div className="absolute left-[7px] top-3 bottom-3 w-px bg-border" />
                  <div className="space-y-4">
                    {auditEntries.slice(0, 6).map((entry) => (
                      <div key={entry.log_id} className="relative flex gap-4 pl-6">
                        <div className="absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full border-2 border-accent bg-background flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{entry.action} <span className="text-muted-foreground font-normal">on {entry.object_type}</span></p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{entry.details}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] text-muted-foreground font-mono">{formatTimestamp(entry.timestamp)}</span>
                            <span className="text-[10px] text-muted-foreground">by {entry.user}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ---- CASES LIST VIEW ----
function CasesListView({
  cases,
  onSelectCase,
  onOpenCreateCase,
}: {
  cases: CaseItem[]
  onSelectCase: (c: CaseItem) => void
  onOpenCreateCase: () => void
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredCases = useMemo(() => {
    return cases.filter(c => {
      const matchesSearch = !searchQuery || (c.title?.toLowerCase().includes(searchQuery.toLowerCase()) || c.creator?.toLowerCase().includes(searchQuery.toLowerCase()) || c.case_id?.toLowerCase().includes(searchQuery.toLowerCase()))
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [cases, searchQuery, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Cases</h1>
          <p className="text-sm text-muted-foreground mt-1">{cases.length} total cases in the system</p>
        </div>
        <Button onClick={onOpenCreateCase} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
          <HiOutlinePlus className="h-4 w-4 mr-2" />
          Create Case
        </Button>
      </div>

      <Card className={cn(glassCard, "p-0")}>
        <div className="flex items-center gap-3 p-4 border-b border-border/50">
          <div className="relative flex-1">
            <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search cases by title, creator, or ID..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px] bg-secondary/50 border-border/50 rounded-[0.625rem]">
              <HiOutlineFilter className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filteredCases.length === 0 ? (
          <div className="text-center py-16">
            <HiOutlineFolder className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground text-sm">No cases found matching your criteria.</p>
            <Button variant="ghost" className="mt-3 text-accent text-sm" onClick={onOpenCreateCase}>Create a new case</Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs uppercase tracking-wider">Case ID</TableHead>
                <TableHead className="text-xs uppercase tracking-wider">Title</TableHead>
                <TableHead className="text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="text-xs uppercase tracking-wider">Creator</TableHead>
                <TableHead className="text-xs uppercase tracking-wider">Created</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-center">Entities</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-center">Evidence</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map((c) => (
                <TableRow key={c.case_id} className="cursor-pointer hover:bg-secondary/30 transition-colors" onClick={() => onSelectCase(c)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.case_id}</TableCell>
                  <TableCell className="font-medium text-sm max-w-[300px] truncate">{c.title}</TableCell>
                  <TableCell><Badge className={cn("text-[10px] px-1.5 py-0", getStatusBadgeClass(c.status))}>{c.status?.replace('_', ' ') ?? 'unknown'}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.creator}</TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono">{formatDate(c.created_at)}</TableCell>
                  <TableCell className="text-center text-sm">{c.entity_count ?? 0}</TableCell>
                  <TableCell className="text-center text-sm">{c.evidence_count ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  )
}

// ---- CASE DETAIL VIEW ----
function CaseDetailView({
  caseItem,
  onBack,
  onUpdateCase,
  activeAgentId,
  setActiveAgentId,
}: {
  caseItem: CaseItem
  onBack: () => void
  onUpdateCase: (updated: CaseItem) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const [localCase, setLocalCase] = useState<CaseItem>(caseItem)
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Entity form
  const [showEntityDialog, setShowEntityDialog] = useState(false)
  const [entityName, setEntityName] = useState('')
  const [entityType, setEntityType] = useState('person')
  const [metadataEntries, setMetadataEntries] = useState<Array<{ key: string; value: string }>>([{ key: '', value: '' }])

  // Evidence
  const [showEvidenceDialog, setShowEvidenceDialog] = useState(false)
  const [evidenceSource, setEvidenceSource] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleStatusChange = useCallback(async (newStatus: string) => {
    setLoading(true)
    setActiveAgentId(AGENT_IDS.caseManagement)
    setStatusMessage(null)
    const result = await callAIAgent(
      `Update case ${localCase.case_id} status to "${newStatus}". Case title: "${localCase.title}"`,
      AGENT_IDS.caseManagement
    )
    setActiveAgentId(null)
    if (result.success) {
      const updated = { ...localCase, status: newStatus, updated_at: new Date().toISOString() }
      setLocalCase(updated)
      onUpdateCase(updated)
      setStatusMessage({ type: 'success', text: `Status updated to ${newStatus.replace('_', ' ')}` })
    } else {
      setStatusMessage({ type: 'error', text: result?.error || 'Failed to update status' })
    }
    setLoading(false)
    setTimeout(() => setStatusMessage(null), 3000)
  }, [localCase, onUpdateCase, setActiveAgentId])

  const handleAddEntity = useCallback(async () => {
    if (!entityName.trim()) return
    setLoading(true)
    setActiveAgentId(AGENT_IDS.entityIntelligence)
    setStatusMessage(null)
    const metaObj: Record<string, string> = {}
    metadataEntries.forEach(e => { if (e.key.trim()) metaObj[e.key.trim()] = e.value.trim() })
    const result = await callAIAgent(
      `Add a new entity to case ${localCase.case_id}. Entity type: ${entityType}, name: ${entityName}, metadata: ${JSON.stringify(metaObj)}`,
      AGENT_IDS.entityIntelligence
    )
    setActiveAgentId(null)
    if (result.success) {
      const data = result?.response?.result
      const newEntity: EntityItem = {
        entity_id: data?.entity_id || `ENT-${generateId()}`,
        name: data?.entity_name || entityName,
        type: data?.entity_type || entityType,
        case_id: data?.case_id || localCase.case_id,
        created_at: new Date().toISOString(),
        metadata: data?.metadata || JSON.stringify(metaObj),
        metadata_preview: Object.entries(metaObj).map(([k, v]) => `${k}: ${v}`).join(', ').substring(0, 60),
      }
      const updated = {
        ...localCase,
        entities: [...(localCase.entities || []), newEntity],
        entity_count: (localCase.entity_count ?? 0) + 1,
        updated_at: new Date().toISOString(),
      }
      setLocalCase(updated)
      onUpdateCase(updated)
      setEntityName('')
      setEntityType('person')
      setMetadataEntries([{ key: '', value: '' }])
      setShowEntityDialog(false)
      setStatusMessage({ type: 'success', text: `Entity "${newEntity.name}" added successfully` })
    } else {
      setStatusMessage({ type: 'error', text: result?.error || 'Failed to add entity' })
    }
    setLoading(false)
    setTimeout(() => setStatusMessage(null), 4000)
  }, [entityName, entityType, metadataEntries, localCase, onUpdateCase, setActiveAgentId])

  const handleUploadEvidence = useCallback(async (files: FileList | File[]) => {
    const fileArr = Array.from(files)
    if (fileArr.length === 0) return
    setUploading(true)
    setActiveAgentId(AGENT_IDS.evidenceProcessor)
    setStatusMessage(null)

    const uploadResult = await uploadFiles(fileArr)
    if (uploadResult.success && Array.isArray(uploadResult.asset_ids) && uploadResult.asset_ids.length > 0) {
      const result = await callAIAgent(
        `Process uploaded evidence for case ${localCase.case_id}. File name: ${fileArr[0].name}, file size: ${fileArr[0].size} bytes, source: "${evidenceSource || 'digital upload'}". Generate SHA-256 hash and extract metadata.`,
        AGENT_IDS.evidenceProcessor,
        { assets: uploadResult.asset_ids }
      )
      setActiveAgentId(null)
      if (result.success) {
        const data = result?.response?.result
        const newEvidence: EvidenceItem = {
          evidence_id: data?.evidence_id || `EVD-${generateId()}`,
          file_name: data?.file_name || fileArr[0].name,
          file_hash: data?.file_hash || generateId() + generateId() + generateId() + generateId(),
          file_size: data?.file_size || fileArr[0].size,
          case_id: data?.case_id || localCase.case_id,
          source: data?.source || evidenceSource || 'digital upload',
          reliability_score: data?.reliability_score ?? 75,
          created_at: new Date().toISOString(),
          metadata: data?.metadata || '{}',
        }
        const updated = {
          ...localCase,
          evidence: [...(localCase.evidence || []), newEvidence],
          evidence_count: (localCase.evidence_count ?? 0) + 1,
          updated_at: new Date().toISOString(),
        }
        setLocalCase(updated)
        onUpdateCase(updated)
        setShowEvidenceDialog(false)
        setEvidenceSource('')
        setStatusMessage({ type: 'success', text: `Evidence "${newEvidence.file_name}" processed` })
      } else {
        setStatusMessage({ type: 'error', text: result?.error || 'Failed to process evidence' })
      }
    } else {
      setActiveAgentId(null)
      setStatusMessage({ type: 'error', text: uploadResult?.error || 'Failed to upload file' })
    }
    setUploading(false)
    setTimeout(() => setStatusMessage(null), 4000)
  }, [localCase, evidenceSource, onUpdateCase, setActiveAgentId])

  const handleCopyHash = useCallback(async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash)
      setStatusMessage({ type: 'success', text: 'Hash copied to clipboard' })
      setTimeout(() => setStatusMessage(null), 2000)
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to copy' })
    }
  }, [])

  const addMetadataRow = () => setMetadataEntries(prev => [...prev, { key: '', value: '' }])
  const removeMetadataRow = (idx: number) => setMetadataEntries(prev => prev.filter((_, i) => i !== idx))
  const updateMetadataRow = (idx: number, field: 'key' | 'value', val: string) => {
    setMetadataEntries(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e))
  }

  const entities = Array.isArray(localCase.entities) ? localCase.entities : []
  const evidence = Array.isArray(localCase.evidence) ? localCase.evidence : []

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className={cn("px-4 py-3 rounded-[0.625rem] text-sm flex items-center gap-2", statusMessage.type === 'success' ? 'bg-accent/15 text-accent border border-accent/30' : 'bg-red-500/15 text-red-400 border border-red-500/30')}>
          {statusMessage.type === 'success' ? <HiOutlineCheckCircle className="h-4 w-4" /> : <HiOutlineExclamation className="h-4 w-4" />}
          {statusMessage.text}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground">
          <FiChevronLeft className="h-4 w-4 mr-1" /> Back
        </Button>
      </div>

      <Card className={cn(glassCard, "p-0")}>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl font-semibold tracking-tight">{localCase.title}</h1>
                <Badge className={cn("text-xs px-2 py-0.5", getStatusBadgeClass(localCase.status))}>{localCase.status?.replace('_', ' ') ?? 'unknown'}</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed max-w-2xl">{localCase.summary}</p>
              <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1"><HiOutlineUserCircle className="h-3.5 w-3.5" /> {localCase.assigned_to || localCase.creator}</span>
                <span className="flex items-center gap-1"><HiOutlineCalendar className="h-3.5 w-3.5" /> Created {formatDate(localCase.created_at)}</span>
                <span className="flex items-center gap-1"><HiOutlineClock className="h-3.5 w-3.5" /> Updated {formatDate(localCase.updated_at)}</span>
                <span className="font-mono">{localCase.case_id}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={localCase.status} onValueChange={handleStatusChange} disabled={loading}>
                <SelectTrigger className="w-[160px] bg-secondary/50 border-border/50 rounded-[0.625rem]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
              {loading && <Spinner className="text-accent" />}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-secondary/50 rounded-[0.625rem]">
          <TabsTrigger value="overview" className="rounded-md text-sm">Overview</TabsTrigger>
          <TabsTrigger value="entities" className="rounded-md text-sm">Entities ({entities.length})</TabsTrigger>
          <TabsTrigger value="evidence" className="rounded-md text-sm">Evidence ({evidence.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className={cn(glassCard, "p-0 md:col-span-2")}>
              <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Case Summary</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm leading-relaxed text-foreground/90">{renderMarkdown(localCase.summary || 'No summary provided.')}</div>
              </CardContent>
            </Card>
            <div className="space-y-4">
              <Card className={cn(glassCard, "p-0")}>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-3">Case Stats</p>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Entities</span>
                      <span className="text-sm font-semibold">{entities.length}</span>
                    </div>
                    <Separator className="bg-border/30" />
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Evidence</span>
                      <span className="text-sm font-semibold">{evidence.length}</span>
                    </div>
                    <Separator className="bg-border/30" />
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <Badge className={cn("text-[10px] px-1.5 py-0", getStatusBadgeClass(localCase.status))}>{localCase.status?.replace('_', ' ')}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className={cn(glassCard, "p-0")}>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-3">Metadata</p>
                  <div className="space-y-2 text-sm">
                    <div><span className="text-muted-foreground">Assigned:</span> <span className="ml-2">{localCase.assigned_to || 'Unassigned'}</span></div>
                    <div><span className="text-muted-foreground">ID:</span> <span className="ml-2 font-mono text-xs">{localCase.case_id}</span></div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="entities" className="mt-4">
          <Card className={cn(glassCard, "p-0")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Linked Entities</CardTitle>
                <Button size="sm" onClick={() => setShowEntityDialog(true)} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem] text-xs">
                  <HiOutlinePlus className="h-3.5 w-3.5 mr-1" /> Add Entity
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {entities.length === 0 ? (
                <div className="text-center py-12">
                  <FiDatabase className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No entities linked to this case yet.</p>
                  <Button variant="ghost" className="mt-2 text-accent text-sm" onClick={() => setShowEntityDialog(true)}>Add your first entity</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-xs uppercase tracking-wider">Type</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Name</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">ID</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Created</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Metadata</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entities.map((ent) => (
                      <TableRow key={ent.entity_id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center justify-center w-7 h-7 rounded-md bg-accent/10 text-accent">{getEntityIcon(ent.type)}</div>
                            <span className="text-xs capitalize text-muted-foreground">{ent.type}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium text-sm">{ent.name}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{ent.entity_id}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(ent.created_at)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{ent.metadata_preview || '--'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="evidence" className="mt-4">
          <Card className={cn(glassCard, "p-0")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Evidence Chain</CardTitle>
                <Button size="sm" onClick={() => setShowEvidenceDialog(true)} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem] text-xs">
                  <HiOutlineUpload className="h-3.5 w-3.5 mr-1" /> Upload Evidence
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {evidence.length === 0 ? (
                <div className="text-center py-12">
                  <HiOutlineDocumentText className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No evidence uploaded yet.</p>
                  <Button variant="ghost" className="mt-2 text-accent text-sm" onClick={() => setShowEvidenceDialog(true)}>Upload your first evidence file</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-xs uppercase tracking-wider">File</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Hash (SHA-256)</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Source</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Reliability</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {evidence.map((evd) => (
                      <TableRow key={evd.evidence_id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FiFile className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <div>
                              <p className="text-sm font-medium">{evd.file_name}</p>
                              <p className="text-[10px] text-muted-foreground font-mono">{evd.evidence_id}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <code className="font-mono text-xs text-muted-foreground">{truncateHash(evd.file_hash)}</code>
                            <button onClick={() => handleCopyHash(evd.file_hash)} className="text-muted-foreground hover:text-foreground transition-colors p-0.5">
                              <FiCopy className="h-3 w-3" />
                            </button>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground capitalize">{evd.source?.replace('_', ' ') ?? '--'}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 min-w-[100px]">
                            <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                              <div className={cn("h-full rounded-full transition-all", getReliabilityColor(evd.reliability_score ?? 0))} style={{ width: `${evd.reliability_score ?? 0}%` }} />
                            </div>
                            <span className="text-xs font-mono text-muted-foreground w-8 text-right">{evd.reliability_score ?? 0}%</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{formatDate(evd.created_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Entity Dialog */}
      <Dialog open={showEntityDialog} onOpenChange={setShowEntityDialog}>
        <DialogContent className="bg-card border-border rounded-[0.625rem] max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Entity</DialogTitle>
            <DialogDescription>Link a new entity to case {localCase.case_id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Entity Type</Label>
              <Select value={entityType} onValueChange={setEntityType}>
                <SelectTrigger className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="person"><div className="flex items-center gap-2"><FiUser className="h-3.5 w-3.5" /> Person</div></SelectItem>
                  <SelectItem value="business"><div className="flex items-center gap-2"><FiUsers className="h-3.5 w-3.5" /> Business</div></SelectItem>
                  <SelectItem value="phone"><div className="flex items-center gap-2"><FiPhone className="h-3.5 w-3.5" /> Phone</div></SelectItem>
                  <SelectItem value="vehicle"><div className="flex items-center gap-2"><FiTruck className="h-3.5 w-3.5" /> Vehicle</div></SelectItem>
                  <SelectItem value="location"><div className="flex items-center gap-2"><FiMapPin className="h-3.5 w-3.5" /> Location</div></SelectItem>
                  <SelectItem value="account"><div className="flex items-center gap-2"><FiCreditCard className="h-3.5 w-3.5" /> Account</div></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Entity Name</Label>
              <Input value={entityName} onChange={(e) => setEntityName(e.target.value)} placeholder="e.g. John Doe, Acme Corp, +1-555-0100" className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Metadata</Label>
                <Button variant="ghost" size="sm" onClick={addMetadataRow} className="text-accent text-xs h-6 px-2">
                  <HiOutlinePlus className="h-3 w-3 mr-1" /> Add Field
                </Button>
              </div>
              <div className="space-y-2">
                {metadataEntries.map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input value={entry.key} onChange={(e) => updateMetadataRow(idx, 'key', e.target.value)} placeholder="Key" className="flex-1 bg-secondary/50 border-border/50 rounded-[0.625rem] text-sm" />
                    <Input value={entry.value} onChange={(e) => updateMetadataRow(idx, 'value', e.target.value)} placeholder="Value" className="flex-1 bg-secondary/50 border-border/50 rounded-[0.625rem] text-sm" />
                    {metadataEntries.length > 1 && (
                      <Button variant="ghost" size="sm" onClick={() => removeMetadataRow(idx)} className="text-muted-foreground hover:text-red-400 h-8 w-8 p-0">
                        <HiOutlineX className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowEntityDialog(false)}>Cancel</Button>
            <Button onClick={handleAddEntity} disabled={loading || !entityName.trim()} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
              {loading ? <><Spinner className="mr-2" /> Processing...</> : 'Add Entity'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upload Evidence Dialog */}
      <Dialog open={showEvidenceDialog} onOpenChange={setShowEvidenceDialog}>
        <DialogContent className="bg-card border-border rounded-[0.625rem] max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Evidence</DialogTitle>
            <DialogDescription>Upload and process evidence for case {localCase.case_id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Source</Label>
              <Select value={evidenceSource} onValueChange={setEvidenceSource}>
                <SelectTrigger className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="subpoena">Subpoena</SelectItem>
                  <SelectItem value="informant">Informant</SelectItem>
                  <SelectItem value="field_agent">Field Agent</SelectItem>
                  <SelectItem value="system_logs">System Logs</SelectItem>
                  <SelectItem value="digital upload">Digital Upload</SelectItem>
                  <SelectItem value="forensics">Forensics</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div
              className={cn("border-2 border-dashed rounded-[0.625rem] p-8 text-center transition-colors cursor-pointer", dragOver ? "border-accent bg-accent/5" : "border-border/50 hover:border-accent/50")}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                if (e.dataTransfer.files.length > 0) handleUploadEvidence(e.dataTransfer.files)
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <input ref={fileInputRef} type="file" className="hidden" onChange={(e) => { if (e.target.files && e.target.files.length > 0) handleUploadEvidence(e.target.files) }} />
              {uploading ? (
                <div className="flex flex-col items-center gap-2">
                  <Spinner className="h-6 w-6 text-accent" />
                  <p className="text-sm text-muted-foreground">Processing evidence...</p>
                </div>
              ) : (
                <>
                  <HiOutlineUpload className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-sm text-muted-foreground">Drag & drop files here or click to browse</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">PDF, DOCX, XLSX, CSV, images</p>
                </>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowEvidenceDialog(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---- AUDIT LOG VIEW ----
function AuditLogView({
  auditEntries,
  activeAgentId,
  setActiveAgentId,
}: {
  auditEntries: AuditEntry[]
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [objectTypeFilter, setObjectTypeFilter] = useState('all')
  const [complianceQuestion, setComplianceQuestion] = useState('')
  const [complianceAnswer, setComplianceAnswer] = useState('')
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([])
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const filteredEntries = useMemo(() => {
    return auditEntries.filter(e => {
      const matchesSearch = !searchQuery || e.details?.toLowerCase().includes(searchQuery.toLowerCase()) || e.user?.toLowerCase().includes(searchQuery.toLowerCase()) || e.object_id?.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesAction = actionFilter === 'all' || e.action === actionFilter
      const matchesObject = objectTypeFilter === 'all' || e.object_type === objectTypeFilter
      return matchesSearch && matchesAction && matchesObject
    })
  }, [auditEntries, searchQuery, actionFilter, objectTypeFilter])

  const handleComplianceQuestion = useCallback(async () => {
    if (!complianceQuestion.trim()) return
    setLoading(true)
    setActiveAgentId(AGENT_IDS.auditCompliance)
    setComplianceAnswer('')
    setAnomalies([])
    setStatusMessage(null)
    const result = await callAIAgent(complianceQuestion, AGENT_IDS.auditCompliance)
    setActiveAgentId(null)
    if (result.success) {
      const data = result?.response?.result
      const answerText = data?.answer || data?.message || data?.summary || extractText(result.response) || ''
      setComplianceAnswer(answerText)
      if (Array.isArray(data?.anomalies)) setAnomalies(data.anomalies)
    } else {
      setStatusMessage({ type: 'error', text: result?.error || 'Failed to query compliance agent' })
    }
    setLoading(false)
    setTimeout(() => setStatusMessage(null), 4000)
  }, [complianceQuestion, setActiveAgentId])

  const uniqueActions = useMemo(() => {
    const set = new Set(auditEntries.map(e => e.action).filter(Boolean))
    return Array.from(set)
  }, [auditEntries])

  const uniqueObjectTypes = useMemo(() => {
    const set = new Set(auditEntries.map(e => e.object_type).filter(Boolean))
    return Array.from(set)
  }, [auditEntries])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Audit Logs</h1>
        <p className="text-sm text-muted-foreground mt-1">Complete audit trail and compliance monitoring</p>
      </div>

      {statusMessage && (
        <div className={cn("px-4 py-3 rounded-[0.625rem] text-sm flex items-center gap-2", statusMessage.type === 'success' ? 'bg-accent/15 text-accent border border-accent/30' : 'bg-red-500/15 text-red-400 border border-red-500/30')}>
          {statusMessage.type === 'success' ? <HiOutlineCheckCircle className="h-4 w-4" /> : <HiOutlineExclamation className="h-4 w-4" />}
          {statusMessage.text}
        </div>
      )}

      <Card className={cn(glassCard, "p-0")}>
        <div className="flex flex-wrap items-center gap-3 p-4 border-b border-border/50">
          <div className="relative flex-1 min-w-[200px]">
            <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search audit entries..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
          </div>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[140px] bg-secondary/50 border-border/50 rounded-[0.625rem]">
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {uniqueActions.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={objectTypeFilter} onValueChange={setObjectTypeFilter}>
            <SelectTrigger className="w-[140px] bg-secondary/50 border-border/50 rounded-[0.625rem]">
              <SelectValue placeholder="Object" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {uniqueObjectTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="text-center py-16">
            <HiOutlineShieldCheck className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No audit entries found.</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs uppercase tracking-wider">Timestamp</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">User</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Action</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Object Type</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Object ID</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={entry.log_id}>
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">{formatTimestamp(entry.timestamp)}</TableCell>
                    <TableCell className="text-sm">{entry.user}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px] font-mono">{entry.action}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground capitalize">{entry.object_type}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{entry.object_id}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[250px] truncate">{entry.details}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </Card>

      <Card className={cn(glassCard, "p-0")}>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <FiShield className="h-4 w-4 text-accent" /> Compliance Query
          </CardTitle>
          <CardDescription className="text-xs">Ask natural-language questions about audit data, compliance status, or anomalies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input value={complianceQuestion} onChange={(e) => setComplianceQuestion(e.target.value)} placeholder="e.g. Were there any unauthorized access attempts last month?" className="flex-1 bg-secondary/50 border-border/50 rounded-[0.625rem]" onKeyDown={(e) => { if (e.key === 'Enter' && !loading) handleComplianceQuestion() }} />
            <Button onClick={handleComplianceQuestion} disabled={loading || !complianceQuestion.trim()} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
              {loading ? <Spinner className="mr-2" /> : <HiOutlineSearch className="h-4 w-4 mr-2" />}
              {loading ? 'Querying...' : 'Ask'}
            </Button>
          </div>

          {loading && (
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4 bg-secondary" />
              <Skeleton className="h-4 w-1/2 bg-secondary" />
              <Skeleton className="h-4 w-2/3 bg-secondary" />
            </div>
          )}

          {complianceAnswer && !loading && (
            <div className="bg-secondary/30 rounded-[0.625rem] p-4 border border-border/30">
              <div className="flex items-center gap-2 mb-2">
                <HiOutlineCheckCircle className="h-4 w-4 text-accent" />
                <span className="text-xs font-medium text-accent uppercase tracking-wider">Compliance Agent Response</span>
              </div>
              <div className="text-sm leading-relaxed text-foreground/90">{renderMarkdown(complianceAnswer)}</div>
            </div>
          )}

          {anomalies.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Detected Anomalies</p>
              {anomalies.map((a, i) => (
                <div key={i} className={cn("flex items-start gap-3 p-3 rounded-[0.625rem] border", a.severity === 'high' ? 'bg-red-500/10 border-red-500/30' : a.severity === 'medium' ? 'bg-yellow-500/10 border-yellow-500/30' : 'bg-secondary/30 border-border/30')}>
                  <FiAlertTriangle className={cn("h-4 w-4 mt-0.5 flex-shrink-0", a.severity === 'high' ? 'text-red-400' : a.severity === 'medium' ? 'text-yellow-400' : 'text-muted-foreground')} />
                  <div>
                    <p className="text-sm font-medium">{a.type}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{a.description}</p>
                    {a.timestamp && <p className="text-[10px] text-muted-foreground font-mono mt-1">{formatTimestamp(a.timestamp)}</p>}
                  </div>
                  <Badge variant="outline" className={cn("text-[10px] ml-auto", a.severity === 'high' ? 'border-red-500/30 text-red-400' : a.severity === 'medium' ? 'border-yellow-500/30 text-yellow-400' : '')}>{a.severity}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---- DISCOVERY SOURCE HELPERS ----
function getSourceIcon(source: string) {
  const s = (source || '').toLowerCase()
  if (s.includes('court')) return <FiBookOpen className="h-4 w-4" />
  if (s.includes('business') || s.includes('registry')) return <FiUsers className="h-4 w-4" />
  if (s.includes('property')) return <FiMapPin className="h-4 w-4" />
  if (s.includes('news')) return <HiOutlineDocumentText className="h-4 w-4" />
  return <FiDatabase className="h-4 w-4" />
}

function getSourceColor(source: string): string {
  const s = (source || '').toLowerCase()
  if (s.includes('court')) return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
  if (s.includes('business') || s.includes('registry')) return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
  if (s.includes('property')) return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (s.includes('news')) return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
  return 'bg-secondary text-secondary-foreground border-border'
}

function getEntityTypeBadgeColor(type: string): string {
  const t = (type || '').toUpperCase()
  if (t === 'PERSON') return 'bg-blue-500/15 text-blue-400 border-blue-500/30'
  if (t === 'ORG') return 'bg-purple-500/15 text-purple-400 border-purple-500/30'
  if (t === 'GPE') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
  if (t === 'DATE') return 'bg-amber-500/15 text-amber-400 border-amber-500/30'
  if (t === 'MONEY') return 'bg-green-500/15 text-green-400 border-green-500/30'
  return 'bg-secondary text-muted-foreground border-border'
}

function getRelevanceBarColor(score: number): string {
  if (score >= 80) return 'bg-accent'
  if (score >= 60) return 'bg-emerald-500'
  if (score >= 40) return 'bg-yellow-500'
  return 'bg-red-500'
}

// ---- EVIDENCE DISCOVERY WORKSPACE VIEW ----
function DiscoveryWorkspaceView({
  cases,
  activeAgentId,
  setActiveAgentId,
  addAuditEntry,
  onUpdateCase,
}: {
  cases: CaseItem[]
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  addAuditEntry: (action: string, objectType: string, objectId: string, details: string) => void
  onUpdateCase: (updated: CaseItem) => void
}) {
  // Search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Filter state
  const [sourceFilter, setSourceFilter] = useState('all')
  const [entityTypeFilter, setEntityTypeFilter] = useState('all')
  const [dateRange, setDateRange] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Session & results state
  const [sessions, setSessions] = useState<DiscoverySession[]>([])
  const [activeSession, setActiveSession] = useState<DiscoverySession | null>(null)
  const [selectedResults, setSelectedResults] = useState<Set<string>>(new Set())

  // Import state
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [importCaseId, setImportCaseId] = useState('')
  const [importLoading, setImportLoading] = useState(false)

  // View state
  const [activeDiscoveryTab, setActiveDiscoveryTab] = useState('results')
  const [expandedClusters, setExpandedClusters] = useState<Set<string>>(new Set())

  // Perform discovery search
  const handleDiscoverySearch = useCallback(async () => {
    if (!searchQuery.trim()) return
    setSearchLoading(true)
    setActiveAgentId(AGENT_IDS.evidenceDiscovery)
    setStatusMessage(null)
    setSelectedResults(new Set())

    const filters: Record<string, string> = {}
    if (sourceFilter !== 'all') filters.source_type = sourceFilter
    if (entityTypeFilter !== 'all') filters.entity_type = entityTypeFilter
    if (dateRange) filters.date_range = dateRange

    const prompt = `Search for: "${searchQuery}". ${Object.keys(filters).length > 0 ? `Apply filters: ${JSON.stringify(filters)}.` : ''} Query all available public data sources (court records, business registry, property records, news archives). Extract entities (PERSON, ORG, GPE, DATE, MONEY), calculate relevance scores, group into clusters, and generate AI insights with summary, recurring entities, cross-source connections, suggested follow-ups, and confidence level.`

    const result = await callAIAgent(prompt, AGENT_IDS.evidenceDiscovery)
    setActiveAgentId(null)

    if (result.success) {
      const data = result?.response?.result
      const newSession: DiscoverySession = {
        session_id: data?.session_id || `DSC-${generateId()}`,
        search_query: data?.search_query || searchQuery,
        sources_queried: Array.isArray(data?.sources_queried) ? data.sources_queried : ['Court Records', 'Business Registry', 'Property Records', 'News Archives'],
        results: Array.isArray(data?.results) ? data.results.map((r: DiscoveryResult) => ({ ...r, selected: false })) : [],
        clusters: Array.isArray(data?.clusters) ? data.clusters : [],
        ai_insights: data?.ai_insights ? {
          summary: data.ai_insights.summary || '',
          recurring_entities: Array.isArray(data.ai_insights.recurring_entities) ? data.ai_insights.recurring_entities : [],
          cross_source_connections: Array.isArray(data.ai_insights.cross_source_connections) ? data.ai_insights.cross_source_connections : [],
          suggested_followups: Array.isArray(data.ai_insights.suggested_followups) ? data.ai_insights.suggested_followups : [],
          confidence_level: data.ai_insights.confidence_level ?? 0,
          significant_patterns: Array.isArray(data.ai_insights.significant_patterns) ? data.ai_insights.significant_patterns : [],
        } : null,
        total_results: data?.total_results ?? (Array.isArray(data?.results) ? data.results.length : 0),
        created_at: new Date().toISOString(),
      }

      setSessions(prev => [newSession, ...prev])
      setActiveSession(newSession)
      setActiveDiscoveryTab('results')
      addAuditEntry('DISCOVERY_SEARCH', 'discovery_session', newSession.session_id, `Discovery search: "${searchQuery}" - ${newSession.total_results} results found`)
      setStatusMessage({ type: 'success', text: `Found ${newSession.total_results} results across ${newSession.sources_queried.length} sources` })
    } else {
      setStatusMessage({ type: 'error', text: result?.error || 'Discovery search failed' })
    }
    setSearchLoading(false)
    setTimeout(() => setStatusMessage(null), 5000)
  }, [searchQuery, sourceFilter, entityTypeFilter, dateRange, setActiveAgentId, addAuditEntry])

  // Toggle result selection
  const toggleResultSelection = useCallback((resultId: string) => {
    setSelectedResults(prev => {
      const newSet = new Set(prev)
      if (newSet.has(resultId)) newSet.delete(resultId)
      else newSet.add(resultId)
      return newSet
    })
  }, [])

  // Select all / deselect all
  const toggleAllResults = useCallback(() => {
    if (!activeSession) return
    const allIds = activeSession.results.map(r => r.result_id)
    if (selectedResults.size === allIds.length) {
      setSelectedResults(new Set())
    } else {
      setSelectedResults(new Set(allIds))
    }
  }, [activeSession, selectedResults])

  // Import selected results to a case
  const handleImportToCase = useCallback(async () => {
    if (selectedResults.size === 0 || !importCaseId || !activeSession) return
    setImportLoading(true)
    setActiveAgentId(AGENT_IDS.evidenceDiscovery)
    setStatusMessage(null)

    const selectedItems = activeSession.results.filter(r => selectedResults.has(r.result_id))
    const prompt = `Import the following ${selectedItems.length} discovery results into case ${importCaseId}. Results: ${JSON.stringify(selectedItems.map(r => ({ result_id: r.result_id, title: r.title, source: r.source_name, relevance: r.relevance_score })))}. Convert them into evidence records and entity records with full provenance tracking. Preserve source attribution.`

    const result = await callAIAgent(prompt, AGENT_IDS.evidenceDiscovery)
    setActiveAgentId(null)

    if (result.success) {
      const data = result?.response?.result
      const importData = data?.import_results
      const importedEvCount = importData?.imported_evidence_count ?? selectedItems.length
      const importedEntCount = importData?.imported_entity_count ?? 0

      // Update the target case with new evidence
      const targetCase = cases.find(c => c.case_id === importCaseId)
      if (targetCase) {
        const newEvidenceItems: EvidenceItem[] = selectedItems.map(item => ({
          evidence_id: `EVD-${generateId()}`,
          file_name: item.title,
          file_hash: generateId() + generateId() + generateId() + generateId(),
          file_size: 0,
          case_id: importCaseId,
          source: `discovery:${item.source_name}`,
          reliability_score: Math.min(item.relevance_score, 100),
          created_at: new Date().toISOString(),
          metadata: JSON.stringify({ discovery_session: activeSession.session_id, original_url: item.url, source: item.source_name, snippet: item.snippet }),
        }))

        const updatedCase: CaseItem = {
          ...targetCase,
          evidence: [...(targetCase.evidence || []), ...newEvidenceItems],
          evidence_count: (targetCase.evidence_count ?? 0) + newEvidenceItems.length,
          updated_at: new Date().toISOString(),
        }
        onUpdateCase(updatedCase)
      }

      addAuditEntry('DISCOVERY_IMPORT', 'evidence', importCaseId, `Imported ${importedEvCount} evidence items and ${importedEntCount} entities from discovery session ${activeSession.session_id}`)
      setShowImportDialog(false)
      setSelectedResults(new Set())
      setImportCaseId('')
      setStatusMessage({ type: 'success', text: `Successfully imported ${importedEvCount} evidence items into case ${importCaseId}` })
    } else {
      setStatusMessage({ type: 'error', text: result?.error || 'Import failed' })
    }
    setImportLoading(false)
    setTimeout(() => setStatusMessage(null), 5000)
  }, [selectedResults, importCaseId, activeSession, cases, setActiveAgentId, addAuditEntry, onUpdateCase])

  // Toggle cluster expansion
  const toggleCluster = useCallback((clusterId: string) => {
    setExpandedClusters(prev => {
      const newSet = new Set(prev)
      if (newSet.has(clusterId)) newSet.delete(clusterId)
      else newSet.add(clusterId)
      return newSet
    })
  }, [])

  // Use a suggested follow-up as new search
  const useFollowUp = useCallback((query: string) => {
    setSearchQuery(query)
  }, [])

  // Filtered results based on source and entity type
  const filteredResults = useMemo(() => {
    if (!activeSession) return []
    return activeSession.results.filter(r => {
      const matchesSource = sourceFilter === 'all' || r.source_name?.toLowerCase().includes(sourceFilter.toLowerCase())
      return matchesSource
    }).sort((a, b) => (b.relevance_score ?? 0) - (a.relevance_score ?? 0))
  }, [activeSession, sourceFilter])

  const uniqueSources = useMemo(() => {
    if (!activeSession) return []
    const set = new Set(activeSession.results.map(r => r.source_name).filter(Boolean))
    return Array.from(set)
  }, [activeSession])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <HiOutlineGlobe className="h-6 w-6 text-accent" />
            Evidence Discovery Workspace
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Search lawful public data sources, analyze with AI, and import findings into cases</p>
        </div>
        {selectedResults.size > 0 && (
          <Button onClick={() => setShowImportDialog(true)} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
            <FiArrowRight className="h-4 w-4 mr-2" />
            Import {selectedResults.size} to Case
          </Button>
        )}
      </div>

      {/* Status Message */}
      {statusMessage && (
        <div className={cn("px-4 py-3 rounded-[0.625rem] text-sm flex items-center gap-2", statusMessage.type === 'success' ? 'bg-accent/15 text-accent border border-accent/30' : 'bg-red-500/15 text-red-400 border border-red-500/30')}>
          {statusMessage.type === 'success' ? <HiOutlineCheckCircle className="h-4 w-4" /> : <HiOutlineExclamation className="h-4 w-4" />}
          {statusMessage.text}
        </div>
      )}

      {/* Search Section */}
      <Card className={cn(glassCard, "p-0")}>
        <CardContent className="p-5">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search public records, court filings, business registries, property records, news..."
                className="pl-9 bg-secondary/50 border-border/50 rounded-[0.625rem]"
                onKeyDown={(e) => { if (e.key === 'Enter' && !searchLoading) handleDiscoverySearch() }}
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(prev => !prev)}
              className={cn("rounded-[0.625rem] border-border/50", showFilters && "bg-accent/10 border-accent/30 text-accent")}
            >
              <HiOutlineFilter className="h-4 w-4 mr-2" />
              Filters
              {showFilters ? <HiOutlineChevronUp className="h-3 w-3 ml-1" /> : <HiOutlineChevronDown className="h-3 w-3 ml-1" />}
            </Button>
            <Button
              onClick={handleDiscoverySearch}
              disabled={searchLoading || !searchQuery.trim()}
              className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem] min-w-[140px]"
            >
              {searchLoading ? <><Spinner className="mr-2" /> Searching...</> : <><FiTarget className="h-4 w-4 mr-2" /> Discovery Search</>}
            </Button>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="flex flex-wrap items-center gap-3 mt-4 pt-4 border-t border-border/30">
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 block">Source Type</Label>
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger className="w-[160px] bg-secondary/50 border-border/50 rounded-[0.625rem] h-8 text-xs">
                    <SelectValue placeholder="All Sources" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="court">Court Records</SelectItem>
                    <SelectItem value="business">Business Registry</SelectItem>
                    <SelectItem value="property">Property Records</SelectItem>
                    <SelectItem value="news">News Archives</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 block">Entity Type</Label>
                <Select value={entityTypeFilter} onValueChange={setEntityTypeFilter}>
                  <SelectTrigger className="w-[140px] bg-secondary/50 border-border/50 rounded-[0.625rem] h-8 text-xs">
                    <SelectValue placeholder="All Entities" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="PERSON">Person</SelectItem>
                    <SelectItem value="ORG">Organization</SelectItem>
                    <SelectItem value="GPE">Location</SelectItem>
                    <SelectItem value="DATE">Date</SelectItem>
                    <SelectItem value="MONEY">Money</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 block">Date Range</Label>
                <Input
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  placeholder="e.g. 2024-01-01 to 2024-12-31"
                  className="w-[220px] bg-secondary/50 border-border/50 rounded-[0.625rem] h-8 text-xs"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Session History Bar */}
      {sessions.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider flex-shrink-0">Sessions:</span>
          {sessions.map((s) => (
            <button
              key={s.session_id}
              onClick={() => { setActiveSession(s); setSelectedResults(new Set()); setActiveDiscoveryTab('results') }}
              className={cn("flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all flex-shrink-0 border", activeSession?.session_id === s.session_id ? "bg-accent/15 text-accent border-accent/30" : "bg-secondary/50 text-muted-foreground border-border/30 hover:bg-secondary")}
            >
              <HiOutlineSearch className="h-3 w-3" />
              <span className="max-w-[120px] truncate">{s.search_query}</span>
              <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">{s.total_results}</Badge>
            </button>
          ))}
        </div>
      )}

      {/* Results Area */}
      {activeSession ? (
        <div className="space-y-4">
          {/* Session Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold tracking-tight">
                Results for &quot;{activeSession.search_query}&quot;
              </h2>
              <Badge variant="outline" className="text-xs font-mono">{activeSession.total_results} found</Badge>
            </div>
            <div className="flex items-center gap-2">
              {filteredResults.length > 0 && (
                <Button variant="outline" size="sm" onClick={toggleAllResults} className="rounded-[0.625rem] text-xs border-border/50">
                  {selectedResults.size === filteredResults.length ? <><FiCheckSquare className="h-3.5 w-3.5 mr-1.5" /> Deselect All</> : <><FiSquare className="h-3.5 w-3.5 mr-1.5" /> Select All</>}
                </Button>
              )}
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                {Array.isArray(activeSession.sources_queried) && activeSession.sources_queried.map((src) => (
                  <Badge key={src} variant="outline" className={cn("text-[9px] px-1.5 py-0", getSourceColor(src))}>{src}</Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Tabs: Results | Clusters | AI Insights */}
          <Tabs value={activeDiscoveryTab} onValueChange={setActiveDiscoveryTab}>
            <TabsList className="bg-secondary/50 rounded-[0.625rem]">
              <TabsTrigger value="results" className="rounded-md text-sm">
                <FiGrid className="h-3.5 w-3.5 mr-1.5" /> Results ({filteredResults.length})
              </TabsTrigger>
              <TabsTrigger value="clusters" className="rounded-md text-sm">
                <FiLayers className="h-3.5 w-3.5 mr-1.5" /> Clusters ({Array.isArray(activeSession.clusters) ? activeSession.clusters.length : 0})
              </TabsTrigger>
              <TabsTrigger value="insights" className="rounded-md text-sm">
                <FiZap className="h-3.5 w-3.5 mr-1.5" /> AI Insights
              </TabsTrigger>
            </TabsList>

            {/* Results Tab */}
            <TabsContent value="results" className="mt-4 space-y-3">
              {filteredResults.length === 0 ? (
                <Card className={cn(glassCard, "p-0")}>
                  <div className="text-center py-16">
                    <HiOutlineGlobe className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">No results match the current filters.</p>
                  </div>
                </Card>
              ) : (
                filteredResults.map((result) => (
                  <Card key={result.result_id} className={cn(glassCard, "p-0 transition-all duration-200", selectedResults.has(result.result_id) && "ring-1 ring-accent/50 bg-accent/5")}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        {/* Selection checkbox */}
                        <button onClick={() => toggleResultSelection(result.result_id)} className="mt-1 flex-shrink-0">
                          {selectedResults.has(result.result_id) ? (
                            <FiCheckSquare className="h-4.5 w-4.5 text-accent" />
                          ) : (
                            <FiSquare className="h-4.5 w-4.5 text-muted-foreground/50 hover:text-muted-foreground" />
                          )}
                        </button>

                        {/* Source icon */}
                        <div className={cn("flex items-center justify-center w-9 h-9 rounded-[0.625rem] flex-shrink-0", getSourceColor(result.source_name))}>
                          {getSourceIcon(result.source_name)}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-medium leading-tight">{result.title}</h3>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge className={cn("text-[9px] px-1.5 py-0 border", getSourceColor(result.source_name))}>{result.source_name}</Badge>
                                {result.date && <span className="text-[10px] text-muted-foreground font-mono">{result.date}</span>}
                                {result.cluster_id && <Badge variant="outline" className="text-[9px] px-1.5 py-0">{result.cluster_id}</Badge>}
                              </div>
                            </div>

                            {/* Relevance Score */}
                            <div className="flex flex-col items-end flex-shrink-0">
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-1.5 rounded-full bg-secondary overflow-hidden">
                                  <div className={cn("h-full rounded-full", getRelevanceBarColor(result.relevance_score ?? 0))} style={{ width: `${Math.min(result.relevance_score ?? 0, 100)}%` }} />
                                </div>
                                <span className="text-xs font-mono font-semibold w-8 text-right">{result.relevance_score ?? 0}</span>
                              </div>
                              <span className="text-[9px] text-muted-foreground mt-0.5">relevance</span>
                            </div>
                          </div>

                          {/* Snippet */}
                          <p className="text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2">{result.snippet}</p>

                          {/* Extracted Entities */}
                          {Array.isArray(result.extracted_entities) && result.extracted_entities.length > 0 && (
                            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                              <HiOutlineTag className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                              {result.extracted_entities.slice(0, 6).map((ent, idx) => (
                                <Badge key={idx} variant="outline" className={cn("text-[9px] px-1.5 py-0", getEntityTypeBadgeColor(ent.type))}>
                                  {ent.name} <span className="opacity-60 ml-0.5">{ent.type}</span>
                                </Badge>
                              ))}
                              {result.extracted_entities.length > 6 && (
                                <span className="text-[9px] text-muted-foreground">+{result.extracted_entities.length - 6} more</span>
                              )}
                            </div>
                          )}

                          {/* URL */}
                          {result.url && (
                            <div className="flex items-center gap-1 mt-1.5">
                              <FiExternalLink className="h-2.5 w-2.5 text-muted-foreground/40" />
                              <span className="text-[10px] text-muted-foreground/60 font-mono truncate">{result.url}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Clusters Tab */}
            <TabsContent value="clusters" className="mt-4 space-y-3">
              {!Array.isArray(activeSession.clusters) || activeSession.clusters.length === 0 ? (
                <Card className={cn(glassCard, "p-0")}>
                  <div className="text-center py-12">
                    <FiLayers className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">No clusters generated for this search.</p>
                  </div>
                </Card>
              ) : (
                activeSession.clusters.map((cluster) => {
                  const isExpanded = expandedClusters.has(cluster.cluster_id)
                  const clusterResults = activeSession.results.filter(r => r.cluster_id === cluster.cluster_id)
                  return (
                    <Card key={cluster.cluster_id} className={cn(glassCard, "p-0")}>
                      <button onClick={() => toggleCluster(cluster.cluster_id)} className="w-full text-left">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center justify-center w-8 h-8 rounded-[0.625rem] bg-accent/10">
                                <FiLayers className="h-4 w-4 text-accent" />
                              </div>
                              <div>
                                <h3 className="text-sm font-medium">{cluster.label}</h3>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-mono">{cluster.cluster_id}</Badge>
                                  <span className="text-[10px] text-muted-foreground">{cluster.result_count} results</span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              {Array.isArray(cluster.common_entities) && cluster.common_entities.slice(0, 3).map((ent, i) => (
                                <Badge key={i} variant="outline" className="text-[9px] px-1.5 py-0">{ent}</Badge>
                              ))}
                              {isExpanded ? <HiOutlineChevronUp className="h-4 w-4 text-muted-foreground" /> : <HiOutlineChevronDown className="h-4 w-4 text-muted-foreground" />}
                            </div>
                          </div>
                        </CardContent>
                      </button>
                      {isExpanded && clusterResults.length > 0 && (
                        <div className="px-4 pb-4 pt-0 border-t border-border/30 mt-0">
                          <div className="space-y-2 mt-3">
                            {clusterResults.map((r) => (
                              <div key={r.result_id} className="flex items-center justify-between p-2.5 rounded-md bg-secondary/20 border border-border/20">
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  <button onClick={() => toggleResultSelection(r.result_id)} className="flex-shrink-0">
                                    {selectedResults.has(r.result_id) ? <FiCheckSquare className="h-3.5 w-3.5 text-accent" /> : <FiSquare className="h-3.5 w-3.5 text-muted-foreground/40" />}
                                  </button>
                                  <Badge className={cn("text-[8px] px-1 py-0 border flex-shrink-0", getSourceColor(r.source_name))}>{r.source_name}</Badge>
                                  <span className="text-xs truncate">{r.title}</span>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                  <div className="w-10 h-1 rounded-full bg-secondary overflow-hidden">
                                    <div className={cn("h-full rounded-full", getRelevanceBarColor(r.relevance_score ?? 0))} style={{ width: `${Math.min(r.relevance_score ?? 0, 100)}%` }} />
                                  </div>
                                  <span className="text-[10px] font-mono text-muted-foreground w-6 text-right">{r.relevance_score ?? 0}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  )
                })
              )}
            </TabsContent>

            {/* AI Insights Tab */}
            <TabsContent value="insights" className="mt-4 space-y-4">
              {!activeSession.ai_insights ? (
                <Card className={cn(glassCard, "p-0")}>
                  <div className="text-center py-12">
                    <FiZap className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">No AI insights available for this session.</p>
                  </div>
                </Card>
              ) : (
                <>
                  {/* Confidence Meter */}
                  <Card className={cn(glassCard, "p-0")}>
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Confidence Level</p>
                        <span className="text-lg font-bold text-accent">{Math.round((activeSession.ai_insights.confidence_level ?? 0) * 100)}%</span>
                      </div>
                      <Progress value={(activeSession.ai_insights.confidence_level ?? 0) * 100} className="h-2 bg-secondary" />
                    </CardContent>
                  </Card>

                  {/* Summary */}
                  <Card className={cn(glassCard, "p-0")}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <HiOutlineLightBulb className="h-4 w-4 text-accent" /> AI Summary
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm leading-relaxed text-foreground/90">{renderMarkdown(activeSession.ai_insights.summary || 'No summary generated.')}</div>
                    </CardContent>
                  </Card>

                  {/* Recurring Entities */}
                  {Array.isArray(activeSession.ai_insights.recurring_entities) && activeSession.ai_insights.recurring_entities.length > 0 && (
                    <Card className={cn(glassCard, "p-0")}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <HiOutlineRefresh className="h-4 w-4 text-accent" /> Recurring Entities
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {activeSession.ai_insights.recurring_entities.map((ent, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 rounded-[0.625rem] bg-secondary/20 border border-border/20">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className={cn("text-[9px] px-1.5 py-0", getEntityTypeBadgeColor(ent.type))}>{ent.type}</Badge>
                                <span className="text-sm font-medium">{ent.name}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-mono">{ent.occurrence_count}x</Badge>
                                {Array.isArray(ent.sources) && ent.sources.slice(0, 2).map((src, si) => (
                                  <Badge key={si} className={cn("text-[8px] px-1 py-0 border", getSourceColor(src))}>{src}</Badge>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Cross-Source Connections */}
                  {Array.isArray(activeSession.ai_insights.cross_source_connections) && activeSession.ai_insights.cross_source_connections.length > 0 && (
                    <Card className={cn(glassCard, "p-0")}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <HiOutlineLink className="h-4 w-4 text-accent" /> Cross-Source Connections
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {activeSession.ai_insights.cross_source_connections.map((conn, idx) => (
                          <div key={idx} className="p-3 rounded-[0.625rem] bg-secondary/20 border border-border/20">
                            <div className="flex items-center gap-2 mb-1.5">
                              <span className="text-sm font-medium">{conn.entity}</span>
                              <FiArrowRight className="h-3 w-3 text-muted-foreground" />
                              {Array.isArray(conn.sources) && conn.sources.map((src, si) => (
                                <Badge key={si} className={cn("text-[8px] px-1 py-0 border", getSourceColor(src))}>{src}</Badge>
                              ))}
                            </div>
                            <p className="text-xs text-muted-foreground">{conn.significance}</p>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {/* Significant Patterns */}
                  {Array.isArray(activeSession.ai_insights.significant_patterns) && activeSession.ai_insights.significant_patterns.length > 0 && (
                    <Card className={cn(glassCard, "p-0")}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <FiAlertTriangle className="h-4 w-4 text-amber-400" /> Significant Patterns
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {activeSession.ai_insights.significant_patterns.map((pattern, idx) => (
                            <div key={idx} className="flex items-start gap-2 p-2.5 rounded-md bg-amber-500/5 border border-amber-500/20">
                              <FiAlertTriangle className="h-3.5 w-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
                              <p className="text-xs text-foreground/80">{pattern}</p>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Suggested Follow-ups */}
                  {Array.isArray(activeSession.ai_insights.suggested_followups) && activeSession.ai_insights.suggested_followups.length > 0 && (
                    <Card className={cn(glassCard, "p-0")}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <HiOutlineSearch className="h-4 w-4 text-accent" /> Suggested Follow-up Searches
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {activeSession.ai_insights.suggested_followups.map((followup, idx) => (
                            <button
                              key={idx}
                              onClick={() => useFollowUp(followup)}
                              className="w-full flex items-center gap-3 p-3 rounded-[0.625rem] bg-secondary/20 border border-border/20 hover:bg-accent/5 hover:border-accent/20 transition-all text-left group"
                            >
                              <HiOutlineSearch className="h-3.5 w-3.5 text-muted-foreground group-hover:text-accent flex-shrink-0" />
                              <span className="text-xs text-foreground/80 group-hover:text-foreground">{followup}</span>
                              <FiArrowRight className="h-3 w-3 text-muted-foreground/30 group-hover:text-accent ml-auto flex-shrink-0" />
                            </button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        /* Empty State — No session yet */
        <Card className={cn(glassCard, "p-0")}>
          <div className="text-center py-20">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-accent/10 mx-auto mb-4">
              <HiOutlineGlobe className="h-8 w-8 text-accent/60" />
            </div>
            <h3 className="text-base font-semibold mb-2">Start a Discovery Search</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">Enter a search query above to search across court records, business registries, property records, and news archives. AI will analyze, rank, and cluster results automatically.</p>
            <div className="flex items-center justify-center gap-3 mt-6">
              <Badge variant="outline" className="text-[10px] px-2 py-1"><FiBookOpen className="h-3 w-3 mr-1 inline" /> Court Records</Badge>
              <Badge variant="outline" className="text-[10px] px-2 py-1"><FiUsers className="h-3 w-3 mr-1 inline" /> Business Registry</Badge>
              <Badge variant="outline" className="text-[10px] px-2 py-1"><FiMapPin className="h-3 w-3 mr-1 inline" /> Property Records</Badge>
              <Badge variant="outline" className="text-[10px] px-2 py-1"><HiOutlineDocumentText className="h-3 w-3 mr-1 inline" /> News Archives</Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Import to Case Dialog */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="bg-card border-border rounded-[0.625rem] max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FiArrowRight className="h-4 w-4 text-accent" /> Import Discovery Results to Case
            </DialogTitle>
            <DialogDescription>Import {selectedResults.size} selected results as evidence into an existing case</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Target Case</Label>
              <Select value={importCaseId} onValueChange={setImportCaseId}>
                <SelectTrigger className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]">
                  <SelectValue placeholder="Select a case to import into..." />
                </SelectTrigger>
                <SelectContent>
                  {cases.length === 0 ? (
                    <SelectItem value="none" disabled>No cases available -- create a case first</SelectItem>
                  ) : (
                    cases.map(c => (
                      <SelectItem key={c.case_id} value={c.case_id}>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-muted-foreground">{c.case_id}</span>
                          <span>{c.title}</span>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="bg-secondary/20 rounded-[0.625rem] p-3 border border-border/20">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Selected Results Preview</p>
              <ScrollArea className="max-h-[150px]">
                <div className="space-y-1.5">
                  {activeSession?.results.filter(r => selectedResults.has(r.result_id)).map(r => (
                    <div key={r.result_id} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Badge className={cn("text-[8px] px-1 py-0 border flex-shrink-0", getSourceColor(r.source_name))}>{r.source_name}</Badge>
                        <span className="truncate">{r.title}</span>
                      </div>
                      <span className="text-muted-foreground font-mono ml-2">{r.relevance_score}</span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-accent/5 rounded-[0.625rem] p-3 border border-accent/10">
              <FiShield className="h-4 w-4 text-accent flex-shrink-0" />
              <span>Source attribution and provenance metadata will be preserved for all imported results. A full audit trail will be logged.</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowImportDialog(false)}>Cancel</Button>
            <Button
              onClick={handleImportToCase}
              disabled={importLoading || !importCaseId || selectedResults.size === 0}
              className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]"
            >
              {importLoading ? <><Spinner className="mr-2" /> Importing...</> : <><FiArrowRight className="h-4 w-4 mr-2" /> Import {selectedResults.size} Results</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---- SETTINGS VIEW ----
function SettingsView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Platform configuration and agent status</p>
      </div>

      <Card className={cn(glassCard, "p-0")}>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Connected Agents</CardTitle>
          <CardDescription className="text-xs">AI agents powering the InvestiGate platform</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {AGENTS_INFO.map((agent) => (
              <div key={agent.id} className="flex items-center justify-between p-3 rounded-[0.625rem] bg-secondary/30 border border-border/30">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                  <div>
                    <p className="text-sm font-medium">{agent.name}</p>
                    <p className="text-xs text-muted-foreground">{agent.purpose}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">{agent.id.substring(0, 8)}...</Badge>
                  <Badge className="bg-accent/20 text-accent border border-accent/30 text-[10px]">Online</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className={cn(glassCard, "p-0")}>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Platform Info</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-muted-foreground">Version:</span> <span className="ml-2 font-mono text-xs">1.1.0</span></div>
            <div><span className="text-muted-foreground">Environment:</span> <span className="ml-2 font-mono text-xs">Production</span></div>
            <div><span className="text-muted-foreground">Framework:</span> <span className="ml-2 font-mono text-xs">Next.js 14</span></div>
            <div><span className="text-muted-foreground">Agents:</span> <span className="ml-2 font-mono text-xs">{AGENTS_INFO.length} connected</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- AGENT STATUS BAR ----
function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const activeAgent = activeAgentId ? AGENTS_INFO.find(a => a.id === activeAgentId) : null

  if (!activeAgent) return null

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-card/95 backdrop-blur-lg border border-accent/30 rounded-full px-5 py-2.5 shadow-xl shadow-accent/10 flex items-center gap-3">
      <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
      <span className="text-xs font-medium text-accent">{activeAgent.name}</span>
      <span className="text-xs text-muted-foreground">processing...</span>
      <Spinner className="h-3.5 w-3.5 text-accent" />
    </div>
  )
}

// ---- MAIN PAGE ----
export default function Page() {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [cases, setCases] = useState<CaseItem[]>([])
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])
  const [selectedCase, setSelectedCase] = useState<CaseItem | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  // Create case form
  const [newCaseTitle, setNewCaseTitle] = useState('')
  const [newCaseSummary, setNewCaseSummary] = useState('')
  const [newCaseAssignee, setNewCaseAssignee] = useState('')
  const [createLoading, setCreateLoading] = useState(false)
  const [createMessage, setCreateMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Initialize or clear sample data based on toggle
  useEffect(() => {
    if (showSampleData) {
      setCases(getSampleCases())
      setAuditEntries(getSampleAuditEntries())
    } else {
      setCases([])
      setAuditEntries([])
      setSelectedCase(null)
    }
  }, [showSampleData])

  const addAuditEntry = useCallback((action: string, objectType: string, objectId: string, details: string) => {
    const entry: AuditEntry = {
      log_id: `AUD-${generateId()}`,
      timestamp: new Date().toISOString(),
      user: 'Lead Investigator',
      action,
      object_type: objectType,
      object_id: objectId,
      details,
    }
    setAuditEntries(prev => [entry, ...prev])
  }, [])

  const handleSelectCase = useCallback((c: CaseItem) => {
    setSelectedCase(c)
    setCurrentView('case-detail')
  }, [])

  const handleUpdateCase = useCallback((updated: CaseItem) => {
    setCases(prev => prev.map(c => c.case_id === updated.case_id ? updated : c))
    setSelectedCase(updated)
    addAuditEntry('UPDATE', 'case', updated.case_id, `Case "${updated.title}" updated`)
  }, [addAuditEntry])

  const handleNavigate = useCallback((view: ViewType) => {
    setCurrentView(view)
    if (view !== 'case-detail') setSelectedCase(null)
  }, [])

  const handleCreateCase = useCallback(async () => {
    if (!newCaseTitle.trim()) return
    setCreateLoading(true)
    setActiveAgentId(AGENT_IDS.caseManagement)
    setCreateMessage(null)
    const result = await callAIAgent(
      `Create a new investigative case with title: "${newCaseTitle}", summary: "${newCaseSummary}", assigned to: "${newCaseAssignee || 'Lead Investigator'}"`,
      AGENT_IDS.caseManagement
    )
    setActiveAgentId(null)
    if (result.success) {
      const data = result?.response?.result
      const newCase: CaseItem = {
        case_id: data?.case_id || `CSE-${generateId()}`,
        title: data?.case_title || newCaseTitle,
        status: data?.case_status || 'open',
        summary: data?.case_summary || newCaseSummary,
        creator: data?.assigned_to || newCaseAssignee || 'Lead Investigator',
        created_at: data?.created_at || new Date().toISOString(),
        updated_at: data?.updated_at || new Date().toISOString(),
        assigned_to: data?.assigned_to || newCaseAssignee || 'Lead Investigator',
        entity_count: 0,
        evidence_count: 0,
        entities: [],
        evidence: [],
      }
      setCases(prev => [newCase, ...prev])
      addAuditEntry('CREATE', 'case', newCase.case_id, data?.audit_entry || `Case "${newCaseTitle}" created`)
      setNewCaseTitle('')
      setNewCaseSummary('')
      setNewCaseAssignee('')
      setShowCreateDialog(false)
      setCreateMessage({ type: 'success', text: `Case "${newCase.title}" created successfully` })
    } else {
      setCreateMessage({ type: 'error', text: result?.error || 'Failed to create case' })
    }
    setCreateLoading(false)
    setTimeout(() => setCreateMessage(null), 4000)
  }, [newCaseTitle, newCaseSummary, newCaseAssignee, addAuditEntry])

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <div className="min-h-screen bg-background text-foreground flex">
          {/* Sidebar */}
          <Sidebar currentView={currentView} onNavigate={handleNavigate} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(prev => !prev)} />

          {/* Main content */}
          <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
            {/* Top bar */}
            <header className="flex items-center justify-between px-6 py-3 border-b border-border/50 bg-card/50 backdrop-blur-sm">
              <div className="flex items-center gap-3 lg:hidden">
                <Button variant="ghost" size="sm" onClick={() => setSidebarCollapsed(prev => !prev)} className="p-1.5">
                  <HiOutlineMenu className="h-5 w-5" />
                </Button>
              </div>
              <div className="flex-1" />
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
                  <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="sm" className="relative p-1.5 text-muted-foreground hover:text-foreground">
                      <HiOutlineBell className="h-5 w-5" />
                      {auditEntries.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-accent rounded-full" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p className="text-xs">{auditEntries.length} recent events</p></TooltipContent>
                </Tooltip>
              </div>
            </header>

            {/* Create Case Message */}
            {createMessage && currentView !== 'case-detail' && (
              <div className={cn("mx-6 mt-4 px-4 py-3 rounded-[0.625rem] text-sm flex items-center gap-2", createMessage.type === 'success' ? 'bg-accent/15 text-accent border border-accent/30' : 'bg-red-500/15 text-red-400 border border-red-500/30')}>
                {createMessage.type === 'success' ? <HiOutlineCheckCircle className="h-4 w-4" /> : <HiOutlineExclamation className="h-4 w-4" />}
                {createMessage.text}
              </div>
            )}

            {/* Content area */}
            <main className="flex-1 overflow-y-auto p-6">
              {currentView === 'dashboard' && (
                <DashboardView cases={cases} auditEntries={auditEntries} onNavigate={handleNavigate} onSelectCase={handleSelectCase} onOpenCreateCase={() => setShowCreateDialog(true)} />
              )}
              {currentView === 'cases' && (
                <CasesListView cases={cases} onSelectCase={handleSelectCase} onOpenCreateCase={() => setShowCreateDialog(true)} />
              )}
              {currentView === 'case-detail' && selectedCase && (
                <CaseDetailView caseItem={selectedCase} onBack={() => handleNavigate('cases')} onUpdateCase={handleUpdateCase} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
              )}
              {currentView === 'discovery' && (
                <DiscoveryWorkspaceView cases={cases} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} addAuditEntry={addAuditEntry} onUpdateCase={handleUpdateCase} />
              )}
              {currentView === 'audit' && (
                <AuditLogView auditEntries={auditEntries} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
              )}
              {currentView === 'settings' && <SettingsView />}

              {/* Agent Info Footer */}
              <div className="mt-8">
                <Card className={cn(glassCard, "p-0")}>
                  <CardContent className="p-4">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-2">Platform Agents</p>
                    <div className="flex flex-wrap gap-3">
                      {AGENTS_INFO.map(agent => (
                        <div key={agent.id} className="flex items-center gap-2">
                          <div className={cn("w-1.5 h-1.5 rounded-full", activeAgentId === agent.id ? "bg-accent animate-pulse" : "bg-muted-foreground/30")} />
                          <span className="text-[11px] text-muted-foreground">{agent.name}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </main>
          </div>

          {/* Agent Status Bar */}
          <AgentStatusBar activeAgentId={activeAgentId} />

          {/* Create Case Dialog */}
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogContent className="bg-card border-border rounded-[0.625rem] max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New Case</DialogTitle>
                <DialogDescription>Initialize a new investigative case file</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div>
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Case Title *</Label>
                  <Input value={newCaseTitle} onChange={(e) => setNewCaseTitle(e.target.value)} placeholder="e.g. Financial Fraud Investigation - Acme Corp" className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Summary</Label>
                  <Textarea value={newCaseSummary} onChange={(e) => setNewCaseSummary(e.target.value)} placeholder="Describe the case scope, key suspects, and investigation objectives..." rows={4} className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Assigned To</Label>
                  <Input value={newCaseAssignee} onChange={(e) => setNewCaseAssignee(e.target.value)} placeholder="e.g. Agent Torres" className="mt-1.5 bg-secondary/50 border-border/50 rounded-[0.625rem]" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
                <Button onClick={handleCreateCase} disabled={createLoading || !newCaseTitle.trim()} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-[0.625rem]">
                  {createLoading ? <><Spinner className="mr-2" /> Creating...</> : 'Create Case'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
