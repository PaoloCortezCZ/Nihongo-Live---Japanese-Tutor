
import React, { useState, useEffect } from 'react';
import { useLiveSession } from './hooks/useLiveSession';
import { TOPICS, SYSTEM_INSTRUCTION_BASE } from './constants';
import { ConnectionState, Topic, LessonProgress } from './types';
import Visualizer from './components/Visualizer';
import { 
  Mic, MicOff, Phone, PhoneOff, Globe, BookOpen, Utensils, Hash, Calendar, 
  CloudSun, MapPin, Hand, Info, Volume2, RotateCcw, Clock, Pause, Play, 
  CheckCircle, Circle, User, ShoppingBag, Coffee, Store, Train, Users, 
  Heart, Camera, CircleHelp, Smile, Bed, Star, Car, Captions
} from 'lucide-react';

// Icon mapping helper
const getIcon = (iconName: string, className?: string) => {
  const props = { className: className || "w-6 h-6" };
  switch (iconName) {
    case 'hand': return <Hand {...props} />;
    case 'hash': return <Hash {...props} />;
    case 'utensils': return <Utensils {...props} />;
    case 'calendar': return <Calendar {...props} />;
    case 'cloud-sun': return <CloudSun {...props} />;
    case 'map-pin': return <MapPin {...props} />;
    case 'user': return <User {...props} />;
    case 'clock': return <Clock {...props} />;
    case 'car': return <Car {...props} />;
    case 'shopping-bag': return <ShoppingBag {...props} />;
    case 'coffee': return <Coffee {...props} />;
    case 'store': return <Store {...props} />;
    case 'train': return <Train {...props} />;
    case 'users': return <Users {...props} />;
    case 'heart': return <Heart {...props} />;
    case 'camera': return <Camera {...props} />;
    case 'help-circle': return <CircleHelp {...props} />;
    case 'smile': return <Smile {...props} />;
    case 'bed': return <Bed {...props} />;
    case 'star': return <Star {...props} />;
    default: return <BookOpen {...props} />;
  }
};

const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const formatTimeSpent = (totalSeconds: number) => {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  return `${mins}m`;
};

const App: React.FC = () => {
  const { 
    connectionState, 
    connect, 
    disconnect, 
    visualizerData, 
    error,
    replayLastResponse,
    canReplay,
    isReplaying,
    duration: sessionDuration,
    isPaused,
    togglePause,
    currentCaption
  } = useLiveSession();
  
  const [activeTopic, setActiveTopic] = useState<Topic | null>(null);
  const [progress, setProgress] = useState<LessonProgress>({});

  // Load progress from local storage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nihongo_progress');
      if (saved) {
        setProgress(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load progress", e);
    }
  }, []);

  // Save progress whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('nihongo_progress', JSON.stringify(progress));
    } catch (e) {
      console.error("Failed to save progress", e);
    }
  }, [progress]);

  // Track time spent on the active topic
  useEffect(() => {
    let interval: number;
    if (connectionState === ConnectionState.CONNECTED && !isPaused && activeTopic) {
      interval = window.setInterval(() => {
        setProgress(prev => {
          const current = prev[activeTopic.id] || { isCompleted: false, timeSpentSeconds: 0 };
          return {
            ...prev,
            [activeTopic.id]: {
              ...current,
              timeSpentSeconds: current.timeSpentSeconds + 1
            }
          };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [connectionState, isPaused, activeTopic]);
  
  // Handle Topic Selection
  const handleTopicSelect = (topic: Topic) => {
    if (connectionState === ConnectionState.CONNECTED && activeTopic?.id === topic.id) {
       // Just clicking the same card shouldn't reconnect, but maybe focus it
       return;
    }
    
    setActiveTopic(topic);
    // If we are already connected, we must disconnect first to restart with new context
    if (connectionState === ConnectionState.CONNECTED) {
       disconnect();
       setTimeout(() => {
          connect(topic.promptContext);
       }, 500);
    }
  };

  const handleToggleConnection = () => {
    if (connectionState === ConnectionState.CONNECTED || connectionState === ConnectionState.CONNECTING) {
      disconnect();
    } else {
      if (!activeTopic) {
        // Default to Intro if nothing selected
        const defaultTopic = TOPICS[0];
        setActiveTopic(defaultTopic);
        connect(defaultTopic.promptContext);
      } else {
        connect(activeTopic.promptContext);
      }
    }
  };

  const toggleLessonCompletion = (e: React.MouseEvent, topicId: string) => {
    e.stopPropagation(); // Prevent starting lesson when clicking checkbox
    setProgress(prev => {
      const current = prev[topicId] || { isCompleted: false, timeSpentSeconds: 0 };
      return {
        ...prev,
        [topicId]: {
          ...current,
          isCompleted: !current.isCompleted
        }
      };
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden relative">
      
      {/* Header */}
      <header className="flex-none bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-2">
          <div className="bg-rose-500 text-white p-2 rounded-lg">
             <Globe className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">Nihongo Live</h1>
        </div>
        <div className="flex items-center gap-4">
             {connectionState === ConnectionState.CONNECTED && (
                 <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-medium tabular-nums ${isPaused ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-slate-100 border-slate-200 text-slate-600'}`}>
                    {isPaused ? <Pause className="w-4 h-4 fill-current" /> : <Clock className="w-4 h-4" />}
                    {formatDuration(sessionDuration)}
                 </div>
             )}
            <div className="text-sm font-medium px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 hidden sm:block">
               Use Gemini 2.5 Live
            </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-32">
        <div className="max-w-6xl mx-auto space-y-8">
          
          {/* Welcome / Status Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 text-center space-y-4">
             {connectionState === ConnectionState.DISCONNECTED && (
                <>
                  <h2 className="text-2xl font-bold text-slate-800">Japanese Audio Course</h2>
                  <p className="text-slate-500 max-w-md mx-auto">
                    Select a lesson below to start your Pimsleur-style audio class with Sakura, your AI tutor.
                    Track your progress and practice at your own pace.
                  </p>
                </>
             )}

             {connectionState === ConnectionState.CONNECTING && (
                 <div className="flex flex-col items-center animate-pulse">
                    <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center mb-3">
                        <div className="w-6 h-6 border-2 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                    <p className="text-rose-600 font-medium">Connecting to Audio Lesson...</p>
                 </div>
             )}

             {connectionState === ConnectionState.CONNECTED && activeTopic && (
                 <div className="space-y-4">
                     <div className="flex flex-wrap items-center justify-center gap-3">
                         <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border ${isPaused ? 'bg-amber-50 text-amber-700 border-amber-100' : 'bg-green-50 text-green-700 border-green-100'}`}>
                            {isPaused ? (
                                <Pause className="w-4 h-4 fill-current" />
                            ) : (
                                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                            )}
                            {isPaused ? 'Lesson Paused' : 'Live with Sakura'}
                         </div>
                     </div>
                     
                     <h2 className="text-3xl font-bold text-slate-800">{activeTopic.title}</h2>
                     <p className="text-slate-500">{activeTopic.description}</p>
                     
                     {/* Visualizer when connected */}
                     <div className="flex flex-col items-center justify-center py-4 space-y-6">
                        <div className={`bg-slate-50 rounded-2xl px-8 py-6 w-full max-w-sm border border-slate-100 shadow-inner transition-opacity ${isPaused ? 'opacity-50' : 'opacity-100'}`}>
                            <Visualizer frequencies={visualizerData} isActive={!isPaused} />
                        </div>
                        
                        {/* Caption Box */}
                        <div className="min-h-[4rem] w-full max-w-lg px-6 py-4 bg-slate-100 rounded-xl border border-slate-200 text-slate-700 text-lg font-medium leading-relaxed transition-all">
                             {currentCaption ? (
                                 <span className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                                     {currentCaption}
                                 </span>
                             ) : (
                                 <div className="flex items-center justify-center gap-2 text-slate-400 text-sm italic h-full">
                                    <Captions className="w-4 h-4" />
                                    Waiting for tutor...
                                 </div>
                             )}
                        </div>

                        <div className="flex items-center justify-center gap-3">
                           {/* Repeat Button */}
                           <button 
                             onClick={replayLastResponse}
                             disabled={!canReplay || isReplaying}
                             className={`
                               flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium transition-all
                               ${canReplay && !isReplaying
                                 ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm active:scale-95' 
                                 : 'bg-slate-50 border border-slate-100 text-slate-300 cursor-not-allowed'
                               }
                             `}
                           >
                             <RotateCcw className={`w-4 h-4 ${isReplaying ? 'animate-spin-reverse' : ''}`} />
                             {isReplaying ? 'Playing...' : 'Repeat Last'}
                           </button>

                           {/* Pause/Resume Button */}
                           <button 
                             onClick={togglePause}
                             className={`
                               flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium transition-all shadow-sm active:scale-95
                               ${isPaused 
                                 ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100' 
                                 : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                               }
                             `}
                           >
                             {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
                             {isPaused ? 'Resume' : 'Pause'}
                           </button>
                        </div>
                     </div>
                 </div>
             )}
             
             {error && (
                <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100 text-sm">
                   {error}
                </div>
             )}
          </div>

          {/* Topics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {TOPICS.map((topic) => {
              const lessonData = progress[topic.id] || { isCompleted: false, timeSpentSeconds: 0 };
              const isCompleted = lessonData.isCompleted;
              const timeSpent = lessonData.timeSpentSeconds;
              
              return (
                <button
                  key={topic.id}
                  onClick={() => handleTopicSelect(topic)}
                  className={`
                    relative group text-left p-5 rounded-xl border transition-all duration-200 outline-none
                    ${activeTopic?.id === topic.id 
                      ? 'border-rose-400 ring-2 ring-rose-100 shadow-md bg-white' 
                      : 'border-slate-200 bg-white hover:border-rose-200 hover:shadow-sm'
                    }
                    ${isCompleted ? 'bg-slate-50/50' : ''}
                  `}
                >
                  <div className="flex justify-between items-start mb-4">
                      <div className={`
                        inline-flex p-3 rounded-lg transition-colors
                        ${topic.color}
                        ${isCompleted ? 'opacity-75' : ''}
                      `}>
                        {getIcon(topic.icon, "w-6 h-6")}
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => toggleLessonCompletion(e, topic.id)}>
                         {isCompleted ? (
                             <CheckCircle className="w-6 h-6 text-green-500 fill-green-50 cursor-pointer hover:text-green-600" />
                         ) : (
                             <Circle className="w-6 h-6 text-slate-300 cursor-pointer hover:text-slate-400" />
                         )}
                      </div>
                  </div>
                  
                  <h3 className={`font-semibold text-slate-800 mb-1 ${isCompleted ? 'line-through text-slate-500' : ''}`}>
                    {topic.title}
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed mb-4 line-clamp-2">
                     {topic.description}
                  </p>
                  
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{timeSpent > 0 ? formatTimeSpent(timeSpent) : 'Start'}</span>
                  </div>
                  
                  {activeTopic?.id === topic.id && connectionState === ConnectionState.CONNECTED && (
                      <div className="absolute top-4 right-12">
                          {isPaused ? (
                              <div className="bg-amber-100 text-amber-600 p-1.5 rounded-full">
                                  <Pause className="w-3 h-3 fill-current" />
                              </div>
                          ) : (
                              <div className="flex gap-1 p-1.5">
                                 <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce"></span>
                                 <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce delay-75"></span>
                                 <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce delay-150"></span>
                              </div>
                          )}
                      </div>
                  )}
                </button>
              );
            })}
          </div>

        </div>
      </main>

      {/* Floating Action Bar (Sticky Bottom) */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-slate-200 p-4 pb-6 md:pb-6 z-50">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            
            <div className="hidden sm:flex items-center gap-3">
               {activeTopic ? (
                   <div className="flex items-center gap-3 px-4 py-2 bg-slate-100 rounded-full">
                       <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lesson</span>
                       <span className="text-sm font-semibold text-slate-800">{activeTopic.title}</span>
                   </div>
               ) : (
                   <div className="text-sm text-slate-500 italic px-2">Select a lesson to start...</div>
               )}
            </div>

            <div className="flex-1 flex items-center justify-center sm:justify-end gap-4">
                {/* Visualizer for mobile/compact view in bar */}
                {connectionState === ConnectionState.CONNECTED && (
                    <div className={`sm:hidden mr-auto scale-75 origin-left ${isPaused ? 'opacity-50' : 'opacity-100'}`}>
                        <Visualizer frequencies={visualizerData} isActive={!isPaused} />
                    </div>
                )}

                <button
                    onClick={handleToggleConnection}
                    disabled={connectionState === ConnectionState.CONNECTING}
                    className={`
                        h-14 px-8 rounded-full font-semibold text-lg shadow-lg flex items-center gap-3 transition-all transform active:scale-95
                        ${connectionState === ConnectionState.CONNECTED
                            ? 'bg-rose-100 text-rose-600 hover:bg-rose-200 border border-rose-200'
                            : 'bg-rose-600 text-white hover:bg-rose-700 hover:shadow-xl'
                        }
                    `}
                >
                    {connectionState === ConnectionState.CONNECTED ? (
                        <>
                            <PhoneOff className="w-6 h-6" />
                            <span>End Lesson</span>
                        </>
                    ) : connectionState === ConnectionState.CONNECTING ? (
                        <>
                            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                            <span>Connecting...</span>
                        </>
                    ) : (
                        <>
                            <Phone className="w-6 h-6 fill-current" />
                            <span>Start Lesson</span>
                        </>
                    )}
                </button>
            </div>
        </div>
      </div>

    </div>
  );
};

export default App;
