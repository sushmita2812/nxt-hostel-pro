import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PlusCircle, CheckCircle2, Clock, Camera } from 'lucide-react';

export default function InspectorDashboard() {
  return (
    <DashboardLayout title="Inspector">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Today's Inspection</h2>
            <p className="text-muted-foreground">VIT Chennai - Block A</p>
          </div>
          <Button className="gap-2" size="lg">
            <PlusCircle className="h-5 w-5" />
            Start New Inspection
          </Button>
        </div>

        {/* Progress Overview */}
        <Card className="border-2 border-primary">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-2xl font-bold">32 / 120</p>
                  <p className="text-sm text-muted-foreground">Rooms completed today</p>
                </div>
                <Badge className="bg-primary text-primary-foreground text-base px-4 py-1">
                  27% Complete
                </Badge>
              </div>
              <Progress value={27} className="h-3" />
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Target: 40 rooms/day</span>
                <span>8 more to reach target</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Time/Room</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">1.8 min</div>
              <p className="text-xs text-success">
                ↓ 15% faster than yesterday
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Photos Captured</CardTitle>
              <Camera className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">384</div>
              <p className="text-xs text-muted-foreground">
                12 photos per room avg.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Issues Found</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">47</div>
              <p className="text-xs text-muted-foreground">
                18 critical, 29 minor
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Current Assignment */}
        <Card>
          <CardHeader>
            <CardTitle>Current Assignment</CardTitle>
            <CardDescription>Your active inspection task</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border-2 border-dashed border-primary bg-primary/5 p-6">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">UNIVERSITY</p>
                  <p className="text-2xl font-bold">VIT Chennai</p>
                  <div className="flex gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Block</p>
                      <p className="font-medium">Block A</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Floor</p>
                      <p className="font-medium">3rd Floor</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Next Room</p>
                      <p className="font-mono font-bold">301-A</p>
                    </div>
                  </div>
                </div>
                <Button size="lg" className="gap-2">
                  <Camera className="h-5 w-5" />
                  Start Room 301-A
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Inspections */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Inspections</CardTitle>
            <CardDescription>Last 5 rooms you inspected</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { room: '232-C', score: 94, status: 'ready', time: '5 mins ago' },
                { room: '232-B', score: 78, status: 'minor', time: '12 mins ago' },
                { room: '232-A', score: 91, status: 'ready', time: '18 mins ago' },
                { room: '231-D', score: 65, status: 'critical', time: '25 mins ago' },
                { room: '231-C', score: 88, status: 'ready', time: '32 mins ago' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-4">
                    <div className="font-mono text-sm font-medium">{item.room}</div>
                    <Badge 
                      className={
                        item.status === 'ready' 
                          ? 'bg-success text-success-foreground'
                          : item.status === 'critical'
                          ? 'bg-danger text-danger-foreground'
                          : 'bg-warning text-warning-foreground'
                      }
                    >
                      {item.status}
                    </Badge>
                    <span className="text-lg font-bold">{item.score}%</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{item.time}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
