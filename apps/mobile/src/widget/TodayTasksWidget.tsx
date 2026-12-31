import React from 'react';
import {
  FlexWidget,
  TextWidget,
  type ColorProp,
} from 'react-native-android-widget';

export interface WidgetTaskItem {
  id: string;
  title: string;
  trackingType: 'checkbox' | 'quantity' | 'duration' | 'numeric' | 'count';
  progressLabel: string;
  isCompleted: boolean;
}

export interface TodayTasksWidgetProps {
  dateLabel: string;
  streak: number;
  completedCount: number;
  scheduledCount: number;
  tasks: WidgetTaskItem[];
  accentColor?: ColorProp;
}

export function TodayTasksWidget({
  dateLabel,
  streak,
  completedCount,
  scheduledCount,
  tasks,
  accentColor = '#7C5CFF',
}: TodayTasksWidgetProps) {
  const pct =
    scheduledCount > 0 ? Math.min(100, Math.round((completedCount / scheduledCount) * 100)) : 0;
  const allDone = scheduledCount > 0 && completedCount === scheduledCount;
  const barColor: ColorProp = allDone ? '#22C55E' : accentColor;
  const progressFlex = Math.max(pct, pct > 0 ? 6 : 0);
  const remainFlex = Math.max(0, 100 - progressFlex);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0E0A20',
        borderRadius: 20,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'flex-start',
        borderWidth: 1,
        borderColor: '#272042',
      }}
      clickAction="OPEN_APP"
    >
      {/* Header Row: Title + Streak + Count */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="Routinely"
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: '#F8FAFC',
            }}
          />
          <TextWidget
            text={dateLabel}
            style={{
              fontSize: 10,
              color: '#94A3B8',
            }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
          <FlexWidget
            style={{
              backgroundColor: '#231942',
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderWidth: 1,
              borderColor: '#3B2D66',
            }}
          >
            <TextWidget
              text={`🔥 ${streak}d`}
              style={{
                fontSize: 11,
                fontWeight: '700',
                color: '#FBBF24',
              }}
            />
          </FlexWidget>

          <FlexWidget
            style={{
              backgroundColor: allDone ? '#0E2E22' : '#1E1638',
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <TextWidget
              text={`${completedCount}/${scheduledCount}`}
              style={{
                fontSize: 11,
                fontWeight: '700',
                color: allDone ? '#4ADE80' : '#E2E8F0',
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>

      {/* Progress Bar */}
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 5,
          backgroundColor: '#1E1936',
          borderRadius: 999,
          flexDirection: 'row',
          overflow: 'hidden',
          marginBottom: 10,
        }}
      >
        {progressFlex > 0 ? (
          <FlexWidget
            style={{
              flex: progressFlex,
              height: 'match_parent',
              backgroundColor: barColor,
              borderRadius: 999,
            }}
          />
        ) : null}
        {remainFlex > 0 ? (
          <FlexWidget
            style={{
              flex: remainFlex,
              height: 'match_parent',
            }}
          />
        ) : null}
      </FlexWidget>

      {/* Today's Tasks List */}
      {tasks.length === 0 ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            paddingVertical: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#16112E',
            borderRadius: 12,
          }}
        >
          <TextWidget
            text="No tasks scheduled today"
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: '#CBD5E1',
            }}
          />
          <TextWidget
            text="Tap to open Routinely"
            style={{
              fontSize: 10,
              color: '#64748B',
              marginTop: 2,
            }}
          />
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            flexGap: 5,
          }}
        >
          {tasks.slice(0, 5).map((task) => {
            const isCheckable = task.trackingType === 'checkbox';
            return (
              <FlexWidget
                key={task.id}
                clickAction={isCheckable ? 'TOGGLE_TASK' : 'OPEN_APP'}
                clickActionData={isCheckable ? { activityId: task.id } : undefined}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: task.isCompleted ? '#120E24' : '#191334',
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: task.isCompleted ? '#201A3A' : '#2C2350',
                }}
              >
                <FlexWidget
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexGap: 8,
                    marginRight: 6,
                  }}
                >
                  <FlexWidget
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 5,
                      backgroundColor: task.isCompleted ? '#253142' : '#0E0A20',
                      borderWidth: 1,
                      borderColor: task.isCompleted ? '#3D4F68' : barColor,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {task.isCompleted ? (
                      <TextWidget
                        text="✓"
                        style={{
                          fontSize: 10,
                          fontWeight: '700',
                          color: '#94A3B8',
                        }}
                      />
                    ) : null}
                  </FlexWidget>

                  <TextWidget
                    text={task.title}
                    maxLines={1}
                    truncate="END"
                    style={{
                      fontSize: 12,
                      fontWeight: task.isCompleted ? '400' : '600',
                      color: task.isCompleted ? '#64748B' : '#F1F5F9',
                    }}
                  />
                </FlexWidget>

                <TextWidget
                  text={task.progressLabel}
                  style={{
                    fontSize: 10,
                    fontWeight: '600',
                    color: task.isCompleted ? '#4ADE80' : '#94A3B8',
                  }}
                />
              </FlexWidget>
            );
          })}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
