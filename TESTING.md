# NxtWave Hostel Inspection System - Testing Guide

## System Overview

This is an **enterprise-grade hostel inspection management system** built for NxtWave EdTech, managing quality verification across 16 university partnerships and 5,000+ students.

## Test Credentials

To test the system, you need to create users manually in the backend. Here's how:

### Creating Test Users

1. **Go to Backend** → Click "View Backend" button
2. **Navigate to Authentication** → Users
3. **Create 3 test users** with these details:

#### Super Admin User
- Email: `admin@nxtwave.com`
- Password: `admin123`
- Full Name: `Super Admin`
- After creating, go to **Database** → `user_roles` table
- Add role: `super_admin`, leave `university_id` as NULL

#### University Admin User  
- Email: `university@vit.edu`
- Password: `university123`
- Full Name: `VIT Admin`
- After creating, go to **Database** → `user_roles` table
- Add role: `university_admin`, set `university_id` to VIT Chennai's UUID (`11111111-1111-1111-1111-111111111111`)

#### Inspector User
- Email: `inspector@nxtwave.com`
- Password: `inspector123`
- Full Name: `Field Inspector`
- After creating, go to **Database** → `user_roles` table
- Add role: `inspector`, leave `university_id` as NULL

## Testing Each Role

### 1. Super Admin Dashboard (`/admin/dashboard`)
**Login:** admin@nxtwave.com / admin123

**What to Test:**
- ✅ View network-wide overview of all 16 universities
- ✅ See readiness scores (Ready/At Risk/Critical)
- ✅ View universities comparison table
- ✅ Drill down into individual university data
- ✅ Export reports functionality

**Expected Features:**
- Network-level metrics (total universities, readiness breakdown)
- Sortable universities table
- Pattern detection across partnerships
- Full system visibility

### 2. University Admin Dashboard (`/university/dashboard`)
**Login:** university@vit.edu / university123

**What to Test:**
- ✅ View single university (VIT Chennai) readiness report
- ✅ See overall readiness score (78% - At Risk)
- ✅ Review room status breakdown (Ready/Minor/Critical)
- ✅ Check top 5 priority issues
- ✅ Download PDF report
- ✅ View opening timeline countdown

**Expected Features:**
- Large readiness score display
- Status breakdown by room categories
- Priority issues list with costs
- Days until opening counter
- Download reports button

### 3. Inspector Dashboard (`/inspector/dashboard`)
**Login:** inspector@nxtwave.com / inspector123

**What to Test:**
- ✅ View today's progress (X/120 rooms completed)
- ✅ See current assignment details
- ✅ Check performance metrics (time per room, photos captured)
- ✅ Start new inspection workflow
- ✅ View recent inspection history
- ✅ Track issues found

**Expected Features:**
- Progress tracking with percentage
- Current room assignment
- Quick stats (avg time, photos, issues)
- Recent inspections list
- "Start New Inspection" button

## Sample Data Included

The system comes pre-populated with:
- **3 Universities:** VIT Chennai, BITS Pilani, NIIT Bangalore
- **5 Sample Rooms:** Various room types with different scores
- **Room Types:**
  - 2-Sharing AC (₹80,000) - Premium
  - 2-Sharing Non-AC (₹60,000)
  - 3-Sharing AC (₹60,000)
  - 4-Sharing Non-AC (₹35,000) - Budget

## Key Features to Verify

### Design & Branding
- ✅ Professional blue color scheme (#2563EB)
- ✅ Traffic light status system (Green/Yellow/Red)
- ✅ Clean, spacious layouts
- ✅ Enterprise-grade aesthetic
- ✅ Mobile-responsive design

### Security & Permissions
- ✅ Role-based access control (RLS policies)
- ✅ Each role sees only authorized data
- ✅ Secure authentication flow
- ✅ Auto-redirect based on role
- ✅ Protected routes

### Data Integrity
- ✅ All tables have proper indexes
- ✅ Foreign key relationships enforced
- ✅ Automatic timestamp updates
- ✅ Profile auto-creation on signup

## Phase 1 MVP Status ✅

**Completed:**
1. ✅ Role-based authentication (3 roles)
2. ✅ Database schema with RLS
3. ✅ Three role-specific dashboards
4. ✅ Sample data seeded
5. ✅ Professional design system
6. ✅ Secure routing
7. ✅ Mobile-responsive layouts

**Next Phase Features** (Not Yet Built):
- Inspector inspection workflow (photo/video upload)
- AI photo analysis integration
- Issue tracking system
- Re-inspection workflow
- PDF report generation
- Voice assistant (NAVI)
- Pattern detection analytics

## Troubleshooting

### Can't Login?
- Verify user exists in Authentication → Users
- Check user has correct role in `user_roles` table
- Ensure `university_id` is set for university_admin role

### Wrong Dashboard?
- Verify role in `user_roles` table matches expected value
- Clear browser cache and try again
- Check browser console for errors

### Missing Data?
- Universities and rooms are pre-seeded
- Check Database → Tables to verify data exists

## Next Steps

To continue development:
1. Build inspector inspection workflow (photo/video uploads)
2. Integrate AI photo analysis (Claude Vision API)
3. Create issue tracking system
4. Build PDF report generation
5. Add re-inspection tracking
6. Implement analytics and charts

---

**Built with:** React, TypeScript, Tailwind CSS, Lovable Cloud (Supabase)
**Security:** Row Level Security (RLS), Role-based access control
**Design:** Professional enterprise aesthetic, mobile-responsive
