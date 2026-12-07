'use client';

import type React from 'react';
import {
    BaseEdge,
    EdgeLabelRenderer,
    getBezierPath,
    useReactFlow,
    type EdgeProps,
    type EdgeTypes,
} from '@xyflow/react';
import { X } from 'lucide-react';

export function DeletableEdge({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    style = {},
    markerEnd,
    selected,
}: EdgeProps) {
    const { deleteElements } = useReactFlow();

    const [edgePath, labelX, labelY] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
    });

    const handleDetach = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        void deleteElements({ edges: [{ id }] });
    };

    return (
        <>
            <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
            <EdgeLabelRenderer>
                <div
                    style={{
                        position: 'absolute',
                        transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
                        pointerEvents: 'all',
                    }}
                    className="nodrag nopan"
                >
                    <button
                        type="button"
                        onClick={handleDetach}
                        title="Detach / Cancel edge"
                        aria-label="Detach edge"
                        className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] shadow-md transition-all cursor-pointer ${
                            selected
                                ? 'bg-red-600 border-red-400 text-white opacity-100 scale-110'
                                : 'bg-zinc-900/90 border-purple-500/40 text-zinc-300 opacity-75 hover:opacity-100 hover:bg-red-600 hover:border-red-400 hover:text-white hover:scale-110'
                        }`}
                    >
                        <X className="h-3 w-3" />
                    </button>
                </div>
            </EdgeLabelRenderer>
        </>
    );
}

export const deletableEdgeTypes: EdgeTypes = {
    default: DeletableEdge,
};
