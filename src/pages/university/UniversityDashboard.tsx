import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Download, AlertCircle, Calendar, CheckCircle2 } from 'lucide-react';

export default function UniversityDashboard() {
  return (
    <DashboardLayout title="University Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">VIT Chennai</h2>
            <p className="text-muted-foreground">Hostel Readiness Report</p>
          </div>
          <Button className="gap-2">
            <Download className="h-4 w-4" />
            Download Report
          </Button>
        </div>

        {/* Overall Readiness Score */}
        <Card className="border-2 border-warning">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="mb-2 text-6xl font-bold text-warning">78%</div>
              <p className="text-lg font-medium">Overall Readiness</p>
              <Badge className="mt-2 bg-warning text-warning-foreground">
                At Risk - Action Required
              </Badge>
            </div>
            <div className="mt-6 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Target: 90%</span>
                <span className="font-medium">12% to go</span>
              </div>
              <Progress value={78} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Status Breakdown */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Ready Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-success">45</div>
                <div className="text-sm text-muted-foreground">/ 120 rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                90%+ quality score
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Minor Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-warning">58</div>
                <div className="text-sm text-muted-foreground">rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                70-89% quality score
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Critical Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-danger">17</div>
                <div className="text-sm text-muted-foreground">rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Below 70% - urgent fix
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Top 5 Priority Issues */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-danger" />
              Top 5 Priority Issues
            </CardTitle>
            <CardDescription>
              Most critical problems requiring immediate attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { room: '301-A', issue: 'AC not functional', severity: 'critical', cost: '₹25,000' },
                { room: '405-B', issue: 'Water leakage in bathroom', severity: 'high', cost: '₹18,000' },
                { room: '201-C', issue: 'Broken window panes', severity: 'high', cost: '₹12,000' },
                { room: '502-A', issue: 'Electrical wiring exposed', severity: 'critical', cost: '₹30,000' },
                { room: '303-D', issue: 'Geyser not working', severity: 'medium', cost: '₹8,000' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-medium">{item.room}</span>
                      <Badge 
                        variant={item.severity === 'critical' ? 'destructive' : 'secondary'}
                        className="text-xs"
                      >
                        {item.severity}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{item.issue}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{item.cost}</p>
                    <p className="text-xs text-muted-foreground">Est. cost</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Opening Timeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Opening Date</p>
                <p className="text-2xl font-bold">August 15, 2025</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Days Remaining</p>
                <p className="text-2xl font-bold text-warning">45 days</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
