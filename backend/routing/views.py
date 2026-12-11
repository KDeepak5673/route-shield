from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status


@api_view(["GET"])
def health_check(request):
    return Response(
        {
            "status": "healthy",
            "service": "RouteShield API",
            "version": "1.0.0",
            "message": "Backend is running successfully",
            "timestamp": timezone.now().isoformat(),
        },
        status=status.HTTP_200_OK,
    )
